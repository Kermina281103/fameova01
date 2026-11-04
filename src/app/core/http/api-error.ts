/**
 * One error type for the whole app.
 * Components never deal with raw HTTP errors, only with ApiError.
 */
export class ApiError extends Error {
  constructor(
    message: string,
    /** 0 = server unreachable, 404 = not found, 422 = validation, ... */
    readonly status: number,
    readonly errors: string[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }

  get isNetworkError(): boolean {
    return this.status === 0;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }
}

/**
 * Converts any backend error body into ApiError.
 *
 * The backend returns errors in 3 different shapes:
 * 1) ExceptionMiddleware  -> HTTP 200 (!) with PascalCase JSON:
 *      { "IsSuccess": false, "StatusCode": 404, "Message": "...", "Errors": ["..."] }
 * 2) [ApiController] model validation -> HTTP 400 ProblemDetails:
 *      { "title": "...", "status": 400, "errors": { "Price": ["..."] } }
 * 3) Normal camelCase ApiResponse with isSuccess = false.
 */
export function toApiError(body: unknown, httpStatus = 500): ApiError {
  const b = (body ?? {}) as Record<string, unknown>;

  const status = Number(b['statusCode'] ?? b['StatusCode'] ?? b['status'] ?? httpStatus) || httpStatus;
  const message = String(b['message'] ?? b['Message'] ?? b['title'] ?? 'Unexpected error');

  const rawErrors = b['errors'] ?? b['Errors'];
  let errors: string[] = [];
  if (Array.isArray(rawErrors)) {
    errors = rawErrors.map(String);
  } else if (rawErrors && typeof rawErrors === 'object') {
    // ProblemDetails: { field: [messages] } -> flat list
    errors = Object.values(rawErrors as Record<string, string[]>).flat().map(String);
  }

  return new ApiError(message, status, errors);
}