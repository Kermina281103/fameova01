/**
 * Shapes returned by the Famenova backend.
 * Source: Famenova.Application/Responses/ApiResponse.cs
 *         Famenova.Shared/Paginations/PagedResult.cs
 */

/** Every successful endpoint wraps its data like this (camelCase JSON). */
export interface ApiResponse<T> {
  isSuccess: boolean;
  statusCode: number;
  message: string;
  errors: string[];
  data: T | null;
}

/** Used by every "get all" endpoint that supports paging. */
export interface PagedResult<T> {
  items: T[];
  pageNumber: number;
  pageSize: number;
  totalCount: number;
  totalPage: number;
}