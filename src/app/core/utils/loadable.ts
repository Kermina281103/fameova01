import { Observable, catchError, map, of, startWith } from 'rxjs';
import { TranslationKey } from '../i18n/translations';
import { ApiError } from '../http/api-error';
import { errorMessageKey } from '../http/error-message';


export type Loadable<T> =
  | { status: 'loading' }
  | { status: 'ready'; data: T }
  | { status: 'error'; errorKey: TranslationKey; httpStatus: number };

export const LOADING: Loadable<never> = { status: 'loading' };


export function toLoadable<T>(source$: Observable<T>): Observable<Loadable<T>> {
  return source$.pipe(
    map((data): Loadable<T> => ({ status: 'ready', data })),
    startWith(LOADING),
    catchError((error: unknown) =>
      of<Loadable<T>>({
        status: 'error',
        errorKey: errorMessageKey(error),
        httpStatus: error instanceof ApiError ? error.status : 500,
      }),
    ),
  );
}