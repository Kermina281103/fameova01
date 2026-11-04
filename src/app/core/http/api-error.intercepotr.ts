import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiError, toApiError } from './api-error';

/**
 * Runs for EVERY HttpClient request.
 * Turns real HTTP errors (status 0, 400, 500, ...) into our ApiError,
 * so services and components always get the same error type.
 */
export const apiErrorInterceptor: HttpInterceptorFn = (req, next) => {
  return next(req).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)) {
        return throwError(() => error);
      }

      const apiError =
        error.status === 0
          ? new ApiError('Server unreachable', 0) // backend stopped, CORS, or untrusted HTTPS certificate
          : toApiError(error.error, error.status);

      if (!environment.production) {
        console.error(`[API ${apiError.status}] ${req.method} ${req.url}`, apiError.message, apiError.errors);
      }

      return throwError(() => apiError);
    }),
  );
};