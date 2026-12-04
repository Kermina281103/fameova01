import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse, PagedResult } from '../http/api-model';
import { unwrapApi } from '../http/unwrap-api';
import { ProductQuery, ProductResponseDto } from '../models/product.model';

@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/product`;

  /** GET /api/product/get-all?pageIndex&pageSize&search&categoryId&sort */
  getProducts(query: ProductQuery): Observable<PagedResult<ProductResponseDto>> {
    let params = new HttpParams().set('pageIndex', query.pageIndex).set('pageSize', query.pageSize);

    if (query.search?.trim()) params = params.set('search', query.search.trim());
    if (query.categoryId) params = params.set('categoryId', query.categoryId);
    if (query.sort) params = params.set('sort', query.sort);

    return this.http
      .get<ApiResponse<PagedResult<ProductResponseDto>>>(`${this.baseUrl}/get-all`, { params })
      .pipe(
        unwrapApi(),
        map((page) => ({
          ...page,
          // get-all also returns soft-deleted products: never show them
          items: page.items.filter((p) => !p.isDeleted).map(normalizeProduct),
        })),
      );
  }

  /** GET /api/product/get?id= */
  getProduct(id: number): Observable<ProductResponseDto> {
    const params = new HttpParams().set('id', id);
    return this.http
      .get<ApiResponse<ProductResponseDto>>(`${this.baseUrl}/get`, { params })
      .pipe(unwrapApi(), map(normalizeProduct));
  }
}

/** The backend sends "" when there is no image: turn it into null so @if works simply */
function normalizeProduct(p: ProductResponseDto): ProductResponseDto {
  return { ...p, imageUrl: p.imageUrl || null, variants: p.variants ?? [] };
}