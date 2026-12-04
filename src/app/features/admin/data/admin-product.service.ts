import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResult } from '../../../core/http/api-model';
import { unwrapApi } from '../../../core/http/unwrap-api';
import { ProductResponseDto } from '../../../core/models/product.model';
import { AdminProductQuery, ProductFormValue, cleanParams } from './admin.models';

/**
 * ProductController — every action needs the Admin role.
 *   GET    /api/product/get-all?search&categoryId&sort&pageIndex&pageSize   (deleted ones included)
 *   GET    /api/product/get?id=
 *   POST   /api/product/add-product          (multipart)
 *   PUT    /api/product/update?productId=    (multipart, every field optional)
 *   DELETE /api/product/delete?id=
 *   POST   /api/product/increase?productId=&quantity=     (quantity > 0)
 *   POST   /api/product/adjust?productId=&difference=     (+/-, stock can't go below 0)
 */
@Injectable({ providedIn: 'root' })
export class AdminProductService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/product`;

  list(query: AdminProductQuery): Observable<PagedResult<ProductResponseDto>> {
    return this.http
      .get<ApiResponse<PagedResult<ProductResponseDto>>>(`${this.baseUrl}/get-all`, { params: cleanParams(query) })
      .pipe(unwrapApi(), map((page) => ({ ...page, items: page.items.map(normalize) })));
  }

  get(id: number): Observable<ProductResponseDto> {
    const params = new HttpParams().set('id', id);
    return this.http
      .get<ApiResponse<ProductResponseDto>>(`${this.baseUrl}/get`, { params })
      .pipe(unwrapApi(), map(normalize));
  }

  create(value: ProductFormValue): Observable<ProductResponseDto> {
    const form = toFormData(value);
    form.append('Stock', String(value.stock));
    return this.http
      .post<ApiResponse<ProductResponseDto>>(`${this.baseUrl}/add-product`, form)
      .pipe(unwrapApi(), map(normalize));
  }

  update(id: number, value: ProductFormValue): Observable<ProductResponseDto> {
    const params = new HttpParams().set('productId', id);
    return this.http
      .put<ApiResponse<ProductResponseDto>>(`${this.baseUrl}/update`, toFormData(value), { params })
      .pipe(unwrapApi(), map(normalize));
  }

  delete(id: number): Observable<void> {
    const params = new HttpParams().set('id', id);
    return this.http
      .delete<ApiResponse<string>>(`${this.baseUrl}/delete`, { params })
      .pipe(unwrapApi(), map(() => undefined));
  }

  /** Received new stock (quantity > 0) */
  increaseStock(id: number, quantity: number): Observable<ProductResponseDto> {
    const params = new HttpParams().set('productId', id).set('quantity', quantity);
    return this.http
      .post<ApiResponse<ProductResponseDto>>(`${this.baseUrl}/increase`, null, { params })
      .pipe(unwrapApi(), map(normalize));
  }

  /** Correction after counting: +3 or -2 */
  adjustStock(id: number, difference: number): Observable<ProductResponseDto> {
    const params = new HttpParams().set('productId', id).set('difference', difference);
    return this.http
      .post<ApiResponse<ProductResponseDto>>(`${this.baseUrl}/adjust`, null, { params })
      .pipe(unwrapApi(), map(normalize));
  }
}

/** Shared fields of CreateProductDto / UpdateProductDto */
function toFormData(value: ProductFormValue): FormData {
  const form = new FormData();
  form.append('Name', value.name.trim());
  // invariant format ("12.5"), which is what ASP.NET model binding expects
  form.append('Price', String(value.price));
  form.append('CategoryId', String(value.categoryId));
  if (value.description.trim()) form.append('Description', value.description.trim());
  if (value.variantLabel.trim()) form.append('VariantLabel', value.variantLabel.trim());
  if (value.productGroupId !== null) form.append('ProductGroupId', String(value.productGroupId));
  if (value.image) form.append('ImageUrl', value.image);
  if (value.purchaseCost !== null) form.append('PurchaseCost', String(value.purchaseCost));
  return form;
}

function normalize(p: ProductResponseDto): ProductResponseDto {
  return { ...p, imageUrl: p.imageUrl || null, variants: p.variants ?? [] };
}