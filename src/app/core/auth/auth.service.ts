import { HttpClient, HttpContext, HttpContextToken } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { Observable, Subscription, catchError, defer, filter, finalize, map, of, retry, shareReplay, take, tap, throwError, timer } from 'rxjs';

import { environment } from '../../../environments/environment';
import { ApiError } from '../http/api-error';
import { ApiResponse } from '../http/api-model';
import { unwrapApi } from '../http/unwrap-api';
import { ToastService } from '../services/toast.service';
import { parseUtc } from '../utils/date';
import { injectIsBrowser } from '../utils/platform';
import { AppRoles, AuthResponseDto, CurrentUser, LoginRequest, RegisterRequest } from './auth.model';
import { REFRESH_TOKEN_KEY, clearRefreshToken, readRefreshToken, replaceRefreshToken, saveRefreshToken } from './token-storage';

/**
 * Marks a request so the auth interceptor leaves it alone
 * (no Authorization header, no refresh-and-retry on 401).
 * Used for login / register / refresh / logout / OTP.
 */
export const SKIP_AUTH = new HttpContextToken<boolean>(() => false);

interface Session {
  accessToken: string;
  /** ms since 1970 (Date.getTime()) */
  expiresAt: number;
  user: CurrentUser;
}

/** 'unknown' = we are still checking the saved refresh token (first page load) */
export type AuthStatus = 'unknown' | 'authenticated' | 'anonymous';

/** Refresh a little before the real expiry so a request never leaves with a dead token */
const EXPIRY_MARGIN_MS = 30_000;

/** Name of the browser lock that lets only ONE tab at a time use the refresh token */
const REFRESH_LOCK = 'famenova.auth.refresh';

/**
 * Server down / restarting (network error or 5xx) is NOT a rejected token: keep the session and
 * the refresh token, and try again. Only a real refusal (401/400/403...) signs the user out.
 */
function isTransient(error: unknown): boolean {
  return error instanceof ApiError && (error.isNetworkError || error.status >= 500);
}
const REFRESH_RETRIES = 3;

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly isBrowser = injectIsBrowser();
  private readonly baseUrl = `${environment.apiUrl}/Auth`;

  // ---------- state ----------
  private readonly session = signal<Session | null>(null);
  readonly status = signal<AuthStatus>(this.isBrowser ? 'unknown' : 'anonymous');

  readonly user = computed(() => this.session()?.user ?? null);
  readonly isLoggedIn = computed(() => this.session() !== null);
  readonly isCustomer = computed(() => this.hasRole(AppRoles.Customer));
  readonly isAdmin = computed(() => this.hasRole(AppRoles.Admin));

  /** Emits once, when we know whether the user is signed in (used by guards) */
  readonly ready$ = toObservable(this.status).pipe(
    filter((s) => s !== 'unknown'),
    take(1),
  );

  /** The refresh request in progress (shared, so 5 parallel 401s cause only ONE refresh) */
  private refreshInFlight$: Observable<string> | null = null;

  constructor() {
    if (this.isBrowser) {
      this.restoreSession();
      this.followOtherTabs();
    }
  }

  hasRole(role: string): boolean {
    return this.session()?.user.roles.includes(role) ?? false;
  }

  // ---------- API calls ----------

  /** [FromForm] on the backend -> we must send FormData, not JSON */
  login(request: LoginRequest, remember: boolean): Observable<CurrentUser> {
    const form = new FormData();
    form.append('Email', request.email);
    form.append('Password', request.password);

    return this.http
      .post<ApiResponse<AuthResponseDto>>(`${this.baseUrl}/login`, form, { context: skipAuth() })
      .pipe(
        unwrapApi(),
        map((res) => {
          saveRefreshToken(res.refreshToken, remember);
          return this.applyAuth(res);
        }),
      );
  }

  /** Returns the backend message. The backend answers { message } (not an ApiResponse). */
  register(request: RegisterRequest): Observable<string> {
    const form = new FormData();
    form.append('Email', request.email);
    form.append('Password', request.password);
    form.append('FirstName', request.firstName);
    form.append('LastName', request.lastName);
    if (request.phoneNumber) form.append('PhoneNumber', request.phoneNumber);

    return this.http
      .post<{ message: string }>(`${this.baseUrl}/register`, form, { context: skipAuth() })
      .pipe(map((res) => res?.message ?? ''));
  }

  sendOtp(email: string): Observable<void> {
    return this.http
      .post(`${environment.apiUrl}/Otp/send`, { email }, { context: skipAuth() })
      .pipe(map(() => undefined));
  }

  verifyOtp(email: string, code: string): Observable<void> {
    return this.http
      .post(`${environment.apiUrl}/Otp/verify`, { email, code }, { context: skipAuth() })
      .pipe(map(() => undefined));
  }

    /**
   * POST /api/Auth/forget-password  [FromForm] email  -> { message }
   * Same answer whether the account exists or not (so nobody can test which emails are registered).
   * 400 = a code was already sent less than a minute ago.
   */
  forgotPassword(email: string): Observable<void> {
    const form = new FormData();
    form.append('email', email);
    return this.http
      .post(`${this.baseUrl}/forget-password`, form, { context: skipAuth() })
      .pipe(map(() => undefined));
  }

  /**
   * POST /api/Auth/reset-password  [FromBody] { email, otpCode, newPassword } -> { message }
   * The backend also revokes ALL refresh tokens of that user (every device is signed out).
   * 400 = wrong/expired code, or the password breaks the Identity rules.
   */
  resetPassword(email: string, otpCode: string, newPassword: string): Observable<void> {
    return this.http
      .post(`${this.baseUrl}/reset-password`, { email, otpCode, newPassword }, { context: skipAuth() })
      .pipe(map(() => undefined));
  }
  /**
   * POST /api/Auth/refresh -> new access token + NEW refresh token (the old one is revoked).
   *
   * The backend treats a second use of an old refresh token as theft and signs the user out
   * everywhere (AuthService.RefreshAsync -> RevokeAllForUserAsync). With "remember me", every tab
   * shares the token in localStorage, so two tabs refreshing at the same moment would both send the
   * same token and the second would end the session. A browser lock (Web Locks API) makes the tabs
   * take turns, and the token is read only once the lock is held, so each tab sends the latest one.
   */
  refresh(): Observable<string> {
    if (this.refreshInFlight$) return this.refreshInFlight$;

    if (!readRefreshToken()) {
      this.endSession();
      return throwError(() => new Error('No refresh token'));
    }

    this.refreshInFlight$ = this.withRefreshLock(() =>
      defer(() => {
        // read AFTER getting the lock: another tab may have just rotated it
        const refreshToken = readRefreshToken();
        if (!refreshToken) return throwError(() => new Error('No refresh token'));
        return this.http
          .post<ApiResponse<AuthResponseDto>>(`${this.baseUrl}/refresh`, { refreshToken }, { context: skipAuth() })
          .pipe(
            unwrapApi(),
            map((res) => {
              replaceRefreshToken(res.refreshToken);
              this.applyAuth(res);
              return res.accessToken;
            }),
          );
      }).pipe(
        // e.g. the API is restarting: wait 2 s, 4 s, 6 s before giving up
        retry({ count: REFRESH_RETRIES, delay: (error, attempt) => (isTransient(error) ? timer(2000 * attempt) : throwError(() => error)) }),
      ),
    )
      .pipe(
        catchError((error) => {
          if (isTransient(error)) {
            // keep the refresh token: the session comes back as soon as the server answers
            if (this.status() === 'unknown') this.status.set('anonymous');
            this.toast.show({ type: 'error', key: 'common.serverDown' });
          } else {
            this.expireSession();
          }
          return throwError(() => error);
        }),
        finalize(() => (this.refreshInFlight$ = null)),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    return this.refreshInFlight$;
  }

  /**
   * Used by the interceptor before every API call:
   * - no session -> null (request goes without a token)
   * - token about to expire -> refresh first
   */
  getValidAccessToken(): Observable<string | null> {
    if (this.refreshInFlight$) return this.refreshInFlight$;

    const s = this.session();
    if (!s) return of(null);
    if (s.expiresAt - Date.now() > EXPIRY_MARGIN_MS) return of(s.accessToken);

    return this.refresh().pipe(catchError(() => of(null)));
  }

  /** Revokes this device's refresh token on the server, then clears everything locally */
  logout(): void {
    const refreshToken = readRefreshToken();
    this.endSession();
    this.router.navigateByUrl('/');
    if (refreshToken) {
      this.http
        .post(`${this.baseUrl}/logout`, { refreshToken }, { context: skipAuth() })
        .subscribe({ error: () => undefined });
    }
  }

  /** Revokes ALL refresh tokens of this user (every device). Needs a valid access token. */
  logoutAllDevices(): Observable<void> {
    return this.http.post(`${this.baseUrl}/logout-all`, {}).pipe(
      map(() => undefined),
      tap(() => {
        this.endSession();
        this.router.navigateByUrl('/');
      }),
    );
  }

  
  /** Runs `work` while holding the cross-tab refresh lock (or directly where Web Locks don't exist) */
  private withRefreshLock<T>(work: () => Observable<T>): Observable<T> {
    const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
    if (!locks?.request) return work();

    return new Observable<T>((subscriber) => {
      let inner: Subscription | undefined;
      let release: () => void = () => undefined;
      const held = new Promise<void>((resolve) => (release = resolve));

      locks
        .request(REFRESH_LOCK, () => {
          if (subscriber.closed) return undefined;
          inner = work().subscribe({
            next: (value) => subscriber.next(value),
            error: (error: unknown) => {
              release();
              subscriber.error(error);
            },
            complete: () => {
              release();
              subscriber.complete();
            },
          });
          return held;
        })
        .catch((error: unknown) => subscriber.error(error));

      return () => {
        inner?.unsubscribe();
        release();
      };
    });
  }

  /**
   * Another tab signed out (token removed) -> sign out here too, instead of failing later.
   * Another tab rotated the token -> nothing to do: the next refresh reads the new one.
   */
  private followOtherTabs(): void {
    window.addEventListener('storage', (event) => {
      if (event.key !== REFRESH_TOKEN_KEY && event.key !== null) return;
      if (event.newValue === null && !readRefreshToken() && this.session()) {
        this.endSession();
        this.router.navigateByUrl('/');
      }
    });
  }

  private restoreSession(): void {
    if (!readRefreshToken()) {
      this.status.set('anonymous');
      return;
    }
    this.refresh().subscribe({ error: () => undefined });
  }

  private applyAuth(res: AuthResponseDto): CurrentUser {
    const user: CurrentUser = {
      id: res.userId,
      email: res.email,
      fullName: res.fullName,
      roles: res.roles ?? [],
    };
    this.session.set({ accessToken: res.accessToken, expiresAt: parseUtc(res.expiresAtUtc), user });
    this.status.set('authenticated');
    return user;
  }


  private expireSession(): void {
    const wasSignedIn = this.status() === 'authenticated';
    this.endSession();
    if (wasSignedIn) {
      this.toast.show({ type: 'info', key: 'auth.sessionExpired' });
      this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
    }
  }

  private endSession(): void {
    clearRefreshToken();
    this.session.set(null);
    this.status.set('anonymous');
  }
}

function skipAuth(): HttpContext {
  return new HttpContext().set(SKIP_AUTH, true);
}