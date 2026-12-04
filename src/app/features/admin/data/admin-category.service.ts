import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, tap } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResult } from '../../../core/http/api-model';
import { unwrapApi } from '../../../core/http/unwrap-api';
import { CategoryResponseDto } from '../../../core/models/category.model';
import { CategoryService } from '../../../core/services/category.service';
import { CategoryFormValue, CategoryQuery, cleanParams } from './admin.models';

/**
 * CategoryController — every action needs the Admin role.
 *   GET    /api/Category?search&pageIndex&pageSize
 *   GET    /api/Category/{id}
 *   POST   /api/Category        (multipart: Name, Description, DisplayOrder, ImageUrl)
 *   PUT    /api/Category/{id}   (multipart: Name, Description, IsActive, DisplayOrder, ImageUrl)
 *   DELETE /api/Category/{id}
 * Unlike the storefront CategoryService, nothing is cached and inactive categories are included.
 */
@Injectable({ providedIn: 'root' })
export class AdminCategoryService {
  private readonly http = inject(HttpClient);
  private readonly storeCategories = inject(CategoryService);
  private readonly baseUrl = `${environment.apiUrl}/Category`;

  list(query: CategoryQuery): Observable<PagedResult<CategoryResponseDto>> {
    return this.http
      .get<ApiResponse<PagedResult<CategoryResponseDto>>>(this.baseUrl, { params: cleanParams(query) })
      .pipe(unwrapApi(), map((page) => ({ ...page, items: page.items.map(normalize) })));
  }

  /** GET /api/Category/{id} */
  get(id: number): Observable<CategoryResponseDto> {
    return this.http.get<ApiResponse<CategoryResponseDto>>(`${this.baseUrl}/${id}`).pipe(unwrapApi(), map(normalize));
  }

  /** All categories for <select>s, in display order */
  all(): Observable<CategoryResponseDto[]> {
    return this.list({ pageIndex: 1, pageSize: 100 }).pipe(
      map((page) => [...page.items].sort((a, b) => a.displayOrder - b.displayOrder)),
    );
  }

  create(value: CategoryFormValue): Observable<CategoryResponseDto> {
    const form = new FormData();
    form.append('Name', value.name.trim());
    if (value.description.trim()) form.append('Description', value.description.trim());
    if (value.displayOrder) form.append('DisplayOrder', String(value.displayOrder));
    if (value.image) form.append('ImageUrl', value.image);

    return this.http
      .post<ApiResponse<CategoryResponseDto>>(this.baseUrl, form)
      .pipe(unwrapApi(), map(normalize), tap(() => this.storeCategories.invalidate()));
  }

  update(id: number, value: CategoryFormValue): Observable<CategoryResponseDto> {
    const form = new FormData();
    form.append('Name', value.name.trim());
    if (value.description.trim()) form.append('Description', value.description.trim());
    form.append('IsActive', String(value.isActive));
    // 0 = "don't move it" for UpdateAsync
    form.append('DisplayOrder', String(value.displayOrder ?? 0));
    if (value.image) form.append('ImageUrl', value.image);

    return this.http
      .put<ApiResponse<CategoryResponseDto>>(`${this.baseUrl}/${id}`, form)
      .pipe(unwrapApi(), map(normalize), tap(() => this.storeCategories.invalidate()));
  }

  delete(id: number): Observable<void> {
    return this.http
      .delete<ApiResponse<string>>(`${this.baseUrl}/${id}`)
      .pipe(unwrapApi(), map(() => undefined), tap(() => this.storeCategories.invalidate()));
  }
}

function normalize(c: CategoryResponseDto): CategoryResponseDto {
  return { ...c, imageUrl: c.imageUrl || null };
}