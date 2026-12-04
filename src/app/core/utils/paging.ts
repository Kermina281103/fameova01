import { EMPTY, Observable, expand, map, reduce } from 'rxjs';
import { PagedResult } from '../http/api-model';

export interface AllPages<T> {
  items: T[];
  totalCount: number;
  /** false when maxPages was reached before the last page */
  complete: boolean;
}

/**
 * Reads page 1, 2, 3... of a paged endpoint, one request after the other,
 * and returns every item. Stops after `maxPages` so a huge table can't freeze the browser.
 */
export function fetchAllPages<T>(
  fetchPage: (pageIndex: number) => Observable<PagedResult<T>>,
  maxPages = 20,
): Observable<AllPages<T>> {
  return fetchPage(1).pipe(
    // expand's index: 0 for page 1, 1 for page 2, ...
    expand((page, index) => (index + 1 < page.totalPage && index + 1 < maxPages ? fetchPage(index + 2) : EMPTY)),
    reduce(
      (acc, page) => ({ items: acc.items.concat(page.items), totalCount: page.totalCount, read: acc.read + 1, totalPage: page.totalPage }),
      { items: [] as T[], totalCount: 0, read: 0, totalPage: 0 },
    ),
    map((acc) => ({ items: acc.items, totalCount: acc.totalCount, complete: acc.read >= acc.totalPage })),
  );
}
