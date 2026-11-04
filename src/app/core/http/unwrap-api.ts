import { OperatorFunction, map } from 'rxjs';
import { ApiResponse } from './api-model';
import { toApiError } from './api-error';


/**
 * RxJS operator used inside services:
 *
 *   http.get<ApiResponse<X>>(url).pipe(unwrapApi())   // -> Observable<X>
 *
 * - isSuccess === true  -> emits only `data`
 * - anything else       -> throws ApiError
 *
 * Needed because the backend's ExceptionMiddleware answers errors with HTTP 200,
 * so HttpClient thinks the request succeeded.
 */
export function unwrapApi<T>(): OperatorFunction<ApiResponse<T>, T> {
  return map((response) => {
    if (response?.isSuccess === true) {
      return response.data as T;
    }
    throw toApiError(response, 200);
  });
}