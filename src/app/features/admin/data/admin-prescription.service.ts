import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResult } from '../../../core/http/api-model';
import { unwrapApi } from '../../../core/http/unwrap-api';
import {
  PrescriptionDetailsDto,
  PrescriptionListItemDto,
  PrescriptionQuery,
  PrescriptionResponseDto,
} from '../../../core/models/prescription.model';
import { normalizeDetails } from '../../../core/services/prescription.service';
import { cleanParams } from './admin.models';

/**
 * PrescriptionOrderController — Admin role.
 *   GET    getAll?pageIndex&pageSize&status&search&sort&hasClarificationResponse   (P1: empty until fixed)
 *   GET    getWithId?id=
 *   POST   requestClarification?id=     { message }
 *   POST   resume?id=
 *   POST   rejectByAdmin?id=            { rejectReason }
 *   POST   addItem?id=                  { productId, quantity }
 *   DELETE removeItem?id=&itemId=
 *   POST   sendForApproval?id=
 *   POST   startReview?id=              marks the review as started (PendingReview only, idempotent)
 *   PUT    updateItem?id=&itemId=&quantity=   price + stock re-read by the backend
 * Commands answer a short PrescriptionOrderResponseDto: the page reloads the details after each one.
 */
@Injectable({ providedIn: 'root' })
export class AdminPrescriptionService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/PrescriptionOrder`;

  list(query: PrescriptionQuery): Observable<PagedResult<PrescriptionListItemDto>> {
    const { hasClarificationResponse, ...rest } = query;
    const params = cleanParams({
      ...rest,
      hasClarificationResponse:
        hasClarificationResponse === null || hasClarificationResponse === undefined ? null : String(hasClarificationResponse),
    });
    return this.http
      .get<ApiResponse<PagedResult<PrescriptionListItemDto>>>(`${this.baseUrl}/getAll`, { params })
      .pipe(unwrapApi());
  }

  get(id: number): Observable<PrescriptionDetailsDto> {
    return this.http
      .get<ApiResponse<PrescriptionDetailsDto>>(`${this.baseUrl}/getWithId`, { params: idParam(id) })
      .pipe(unwrapApi(), map(normalizeDetails));
  }

  requestClarification(id: number, message: string): Observable<PrescriptionResponseDto> {
    return this.command('requestClarification', id, { message: message.trim() });
  }

  resume(id: number): Observable<PrescriptionResponseDto> {
    return this.command('resume', id, null);
  }

  reject(id: number, reason: string): Observable<PrescriptionResponseDto> {
    return this.command('rejectByAdmin', id, { rejectReason: reason.trim() });
  }

  addItem(id: number, productId: number, quantity: number): Observable<PrescriptionResponseDto> {
    return this.command('addItem', id, { productId, quantity });
  }

  removeItem(id: number, itemId: number): Observable<PrescriptionResponseDto> {
    const params = idParam(id).set('itemId', itemId);
    return this.http
      .delete<ApiResponse<PrescriptionResponseDto>>(`${this.baseUrl}/removeItem`, { params })
      .pipe(unwrapApi());
  }

  sendForApproval(id: number): Observable<PrescriptionResponseDto> {
    return this.command('sendForApproval', id, null);
  }

  startReview(id: number): Observable<PrescriptionDetailsDto> {
    return this.http
      .post<ApiResponse<PrescriptionDetailsDto>>(`${this.baseUrl}/startReview`, null, { params: idParam(id) })
      .pipe(unwrapApi(), map(normalizeDetails));
  }

  updateItem(id: number, itemId: number, quantity: number): Observable<PrescriptionResponseDto> {
    const params = idParam(id).set('itemId', itemId).set('quantity', quantity);
    return this.http
      .put<ApiResponse<PrescriptionResponseDto>>(`${this.baseUrl}/updateItem`, null, { params })
      .pipe(unwrapApi());
  }

  private command(action: string, id: number, body: object | null): Observable<PrescriptionResponseDto> {
    return this.http
      .post<ApiResponse<PrescriptionResponseDto>>(`${this.baseUrl}/${action}`, body, { params: idParam(id) })
      .pipe(unwrapApi());
  }
}

function idParam(id: number): HttpParams {
  return new HttpParams().set('id', id);
}
