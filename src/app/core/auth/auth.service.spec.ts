import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { environment } from '../../../environments/environment';
import { apiErrorInterceptor } from '../http/api-error.intercepotr';
import { authInterceptor } from './auth.interceptor';
import { AuthResponseDto } from './auth.model';
import { AuthService } from './auth.service';

const api = environment.apiUrl;

function authResponse(n: number, minutes = 15): AuthResponseDto {
  return {
    accessToken: `at${n}`,
    expiresAtUtc: new Date(Date.now() + minutes * 60_000).toISOString(),
    userId: 7,
    email: 'c@x.com',
    fullName: 'Customer',
    roles: ['Customer'],
    refreshToken: `rt${n}`,
    refreshTokenExpiresAtUtc: new Date(Date.now() + 7 * 864e5).toISOString(),
  };
}
const ok = <T>(data: T) => ({ isSuccess: true, statusCode: 200, message: 'ok', errors: [], data });
/** The refresh waits for a browser lock (shared by all tabs), which is granted asynchronously */
const lockGranted = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('AuthService + authInterceptor', () => {
  let auth: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor, apiErrorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function login(remember = false): Promise<void> {
    const done = new Promise<void>((resolve) => auth.login({ email: 'c@x.com', password: 'x' }, remember).subscribe(() => resolve()));
    const req = http.expectOne(`${api}/Auth/login`);
    expect(req.request.body instanceof FormData).withContext('[FromForm] needs FormData').toBeTrue();
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush(ok(authResponse(1)));
    await done;
  }

  it('starts anonymous when no refresh token is saved', () => {
    expect(auth.status()).toBe('anonymous');
  });

  it('login: access token only in memory, refresh token in sessionStorage', async () => {
    await login(false);
    expect(auth.isLoggedIn()).toBeTrue();
    expect(sessionStorage.getItem('famenova.rt')).toBe('rt1');
    expect(localStorage.getItem('famenova.rt')).toBeNull();
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain('at1');
  });

  it('"remember me" keeps the refresh token in localStorage', async () => {
    await login(true);
    expect(localStorage.getItem('famenova.rt')).toBe('rt1');
  });

  it('adds the Bearer token to API calls, never to other hosts', async () => {
    await login();
    TestBed.inject(HttpClient).get(`${api}/Order/my`).subscribe();
    TestBed.inject(HttpClient).get('https://example.com/x').subscribe();

    expect(http.expectOne(`${api}/Order/my`).request.headers.get('Authorization')).toBe('Bearer at1');
    expect(http.expectOne('https://example.com/x').request.headers.has('Authorization')).toBeFalse();
  });

  it('two parallel 401s cause ONE refresh, then both requests are retried with the new token', async () => {
    await login();
    const client = TestBed.inject(HttpClient);
    const results: string[] = [];
    client.get<string>(`${api}/a`).subscribe((v) => results.push(v));
    client.get<string>(`${api}/b`).subscribe((v) => results.push(v));

    http.expectOne(`${api}/a`).flush(null, { status: 401, statusText: 'Unauthorized' });
    http.expectOne(`${api}/b`).flush(null, { status: 401, statusText: 'Unauthorized' });
    await lockGranted();

    const refresh = http.expectOne(`${api}/Auth/refresh`); // expectOne fails if there were two
    expect(refresh.request.body).toEqual({ refreshToken: 'rt1' });
    refresh.flush(ok(authResponse(2)));

    const retryA = http.expectOne(`${api}/a`);
    const retryB = http.expectOne(`${api}/b`);
    expect(retryA.request.headers.get('Authorization')).toBe('Bearer at2');
    retryA.flush('A');
    retryB.flush('B');

    expect(results.sort()).toEqual(['A', 'B']);
    expect(sessionStorage.getItem('famenova.rt')).withContext('rotated token saved').toBe('rt2');
  });

  it('a failed refresh ends the session', async () => {
    await login();
    let failed = false;
    TestBed.inject(HttpClient).get(`${api}/a`).subscribe({ error: () => (failed = true) });

    http.expectOne(`${api}/a`).flush(null, { status: 401, statusText: 'Unauthorized' });
    await lockGranted();
    http.expectOne(`${api}/Auth/refresh`).flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(failed).toBeTrue();
    expect(auth.isLoggedIn()).toBeFalse();
    expect(sessionStorage.getItem('famenova.rt')).toBeNull();
  });

  it('waits for the other tab, then refreshes with the token THAT tab saved (no reuse -> no forced logout)', async () => {
    await login(true);
    // another tab holds the refresh lock and rotates the token meanwhile
    let releaseOtherTab!: () => void;
    const otherTab = navigator.locks.request('famenova.auth.refresh', () => new Promise<void>((r) => (releaseOtherTab = r)));
    await lockGranted();

    TestBed.inject(HttpClient).get(`${api}/a`).subscribe();
    http.expectOne(`${api}/a`).flush(null, { status: 401, statusText: 'Unauthorized' });
    await lockGranted();
    http.expectNone(`${api}/Auth/refresh`); // still waiting for the other tab

    localStorage.setItem('famenova.rt', 'rt-from-other-tab');
    releaseOtherTab();
    await otherTab;
    await lockGranted();

    const refresh = http.expectOne(`${api}/Auth/refresh`);
    expect(refresh.request.body).toEqual({ refreshToken: 'rt-from-other-tab' });
    refresh.flush(ok(authResponse(3)));
    http.expectOne(`${api}/a`).flush('A');
    expect(auth.isLoggedIn()).toBeTrue();
  });

  it('forgotPassword sends the email as form data', () => {
    auth.forgotPassword('c@x.com').subscribe();
    const req = http.expectOne(`${api}/Auth/forget-password`);
    expect((req.request.body as FormData).get('email')).toBe('c@x.com');
    req.flush({ message: 'ok' });
  });

  it('resetPassword sends { email, otpCode, newPassword } as JSON', () => {
    auth.resetPassword('c@x.com', '123456', 'Passw0rd!').subscribe();
    const req = http.expectOne(`${api}/Auth/reset-password`);
    expect(req.request.body).toEqual({ email: 'c@x.com', otpCode: '123456', newPassword: 'Passw0rd!' });
    req.flush({ message: 'ok' });
  });
});