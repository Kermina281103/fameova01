import { HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import { ApiError } from '../http/api-error';
import { AuthService, SKIP_AUTH } from './auth.service';

/**
 * 1) Adds "Authorization: Bearer <token>" to every request sent to OUR API.
 * 2) If the API answers 401 (token expired/revoked), refreshes ONCE and retries the request.
 * 3) If the refresh fails, the session is over -> AuthService sends the user to /login.
 *
 * Registered BEFORE apiErrorInterceptor, so errors reach us already converted to ApiError.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  // Auth endpoints and other hosts (e.g. Paymob, Google Fonts) are left untouched.
  // This check must come BEFORE inject(AuthService): AuthService itself sends
  // a SKIP_AUTH refresh request while it is being created.
  if (req.context.get(SKIP_AUTH) || !req.url.startsWith(environment.apiUrl)) {
    return next(req);
  }

  const auth = inject(AuthService);

  return auth.getValidAccessToken().pipe(
    switchMap((token) => next(withToken(req, token))),
    catchError((error: unknown) => {
      const isUnauthorized = error instanceof ApiError && error.status === 401;
      if (!isUnauthorized || !auth.isLoggedIn()) {
        return throwError(() => error);
      }
      // The token was rejected: get a new one and try ONE more time
      return auth.refresh().pipe(
        // refresh failed: AuthService already ended the session and redirected to /login.
        // (placed BEFORE switchMap so it only catches refresh errors, not the retry's errors)
        catchError(() => throwError(() => error)),
        switchMap((newToken) => next(withToken(req, newToken))),
      );
    }),
  );
};

function withToken(req: HttpRequest<unknown>, token: string | null): HttpRequest<unknown> {
  return token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
}