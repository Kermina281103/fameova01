import { HttpClient, HttpParams } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { environment } from "../../../environments/environment";
import { CategoryResponseDto } from "../models/category.model";
import { catchError, map, Observable, shareReplay, throwError } from "rxjs";
import { ApiResponse, PagedResult } from "../http/api-model";
import { unwrapApi } from "../http/unwrap-api";

@Injectable({providedIn:'root'})

export class CategoryService{
    private readonly http=inject(HttpClient);
    private readonly baseUrl=`${environment.apiUrl}/Category`;

  private activeCategories$?: Observable<CategoryResponseDto[]>;

     getActiveCategories(): Observable<CategoryResponseDto[]> {
    if (!this.activeCategories$) {
      const params = new HttpParams().set('pageIndex', 1).set('pageSize', 100);

      this.activeCategories$ = this.http
        .get<ApiResponse<PagedResult<CategoryResponseDto>>>(this.baseUrl, { params })
        .pipe(
          unwrapApi(),
          map((page) =>
            page.items
              .filter((c) => c.isActive)
              .map((c) => ({ ...c, imageUrl: c.imageUrl || null }))
              .sort((a, b) => a.displayOrder - b.displayOrder),
          ),
          shareReplay({ bufferSize: 1, refCount: false }),

          catchError((error) => {
            this.activeCategories$ = undefined;
            return throwError(() => error);
          }),
        );
    }
    return this.activeCategories$;
  }

  /**
   * Forget the cached list. Called by the admin area after a category is created, edited
   * (e.g. hidden) or deleted, so the store header / home don't keep showing the old list.
   */
  invalidate(): void {
    this.activeCategories$ = undefined;
  }
}