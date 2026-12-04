import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { BACKEND_FEATURES } from '../config/backend-features';
import { ApiError } from '../http/api-error';
import { ApiResponse, PagedResult } from '../http/api-model';
import { unwrapApi } from '../http/unwrap-api';
import { OrderDetailsDto } from '../models/order.model';
import {
  CreatePrescriptionValue,
  PrescriptionDetailsDto,
  PrescriptionListItemDto,
  PrescriptionQuery,
  PrescriptionResponseDto,
} from '../models/prescription.model';
import { absoluteApiUrl } from '../utils/api-url';
import { fetchAllPages } from '../utils/paging';

/** What the customer details page can show */
export interface CustomerPrescriptionView {
  summary: PrescriptionListItemDto;
  /** null while the backend has no real details endpoint (P2): items, question, linked order unknown */
  details: PrescriptionDetailsDto | null;
}

/** Statuses meaning "this endpoint can't serve the request as written", not "not found" */
const CONTRACT_MISMATCH = [400, 405, 415];

/**
 * PrescriptionOrderController — Customer role.
 *   POST /api/PrescriptionOrder/create                 multipart CreatePrescriptionOrderDto
 *   GET  /api/PrescriptionOrder/my?pageIndex&pageSize&status&sort
 *   GET  /api/PrescriptionOrder/myWithId?id=           (P2: detected at run time, see mineById)
 *   POST /api/PrescriptionOrder/approveCustomer?id=    -> creates a regular Order (OrderDetailsDto)
 *   POST /api/PrescriptionOrder/rejectCustomer?id=
 *   POST /api/PrescriptionOrder/provideClarification?id=   multipart (P3: today Admin-only -> 403)
 */
@Injectable({ providedIn: 'root' })
export class PrescriptionService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/PrescriptionOrder`;

  create(value: CreatePrescriptionValue): Observable<PrescriptionResponseDto> {
    const form = new FormData();
    form.append('PrescriptionImageUrl', value.file);
    form.append('DeliveryAddress.Street', value.deliveryAddress.street.trim());
    form.append('DeliveryAddress.City', value.deliveryAddress.city.trim());
    if (value.deliveryAddress.zipCode) form.append('DeliveryAddress.ZipCode', value.deliveryAddress.zipCode);
    form.append('PhoneNumber', value.phoneNumber);
    if (BACKEND_FEATURES.prescriptionNotes && value.notes.trim()) form.append('CustomerNotes', value.notes.trim());
    return this.http.post<ApiResponse<PrescriptionResponseDto>>(`${this.baseUrl}/create`, form).pipe(unwrapApi());
  }

  mine(query: PrescriptionQuery): Observable<PagedResult<PrescriptionListItemDto>> {
    let params = new HttpParams().set('pageIndex', query.pageIndex).set('pageSize', query.pageSize);
    if (query.status) params = params.set('status', query.status);
    if (query.sort) params = params.set('sort', query.sort);
    return this.http
      .get<ApiResponse<PagedResult<PrescriptionListItemDto>>>(`${this.baseUrl}/my`, { params })
      .pipe(unwrapApi());
  }

  /**
   * One prescription of the signed-in customer.
   *
   * Asks GET myWithId?id= first and looks at what comes back, so nothing has to be switched on:
   * - a PrescriptionOrderDetailsDto (backend P2 fixed) -> full details (items, question, order)
   * - anything else: today `myWithId` takes PrescriptionOrderSpecParams from the BODY, so a GET is
   *   refused (400/415) or answers a paged list -> fall back to finding the prescription in the
   *   customer's own list (real data, fewer fields) and `details` stays null.
   */
  mineById(id: number): Observable<CustomerPrescriptionView> {
    const params = new HttpParams().set('id', id);
    return this.http.get<ApiResponse<unknown>>(`${this.baseUrl}/myWithId`, { params }).pipe(
      unwrapApi(),
      catchError((error: unknown) =>
        error instanceof ApiError && CONTRACT_MISMATCH.includes(error.status) ? of(null) : throwError(() => error),
      ),
      switchMap((data): Observable<CustomerPrescriptionView> => {
        if (isDetails(data, id)) {
          const details = normalizeDetails(data);
          return of({ details, summary: summaryOf(details) });
        }
        return this.findInMyList(id);
      }),
    );
  }

  private findInMyList(id: number): Observable<CustomerPrescriptionView> {
    return fetchAllPages((pageIndex) => this.mine({ pageIndex, pageSize: 50, sort: 'createdon' }), 40).pipe(
      map((all) => {
        const summary = all.items.find((p) => p.id === id);
        if (!summary) throw new ApiError('Prescription not found', 404);
        return { summary, details: null };
      }),
    );
  }

  /** The customer accepts the pharmacy's proposal: the backend creates a regular (pending) order */
  approve(id: number): Observable<OrderDetailsDto> {
    const params = new HttpParams().set('id', id);
    return this.http
      .post<ApiResponse<OrderDetailsDto>>(`${this.baseUrl}/approveCustomer`, null, { params })
      .pipe(unwrapApi());
  }

  reject(id: number): Observable<PrescriptionResponseDto> {
    const params = new HttpParams().set('id', id);
    return this.http
      .post<ApiResponse<PrescriptionResponseDto>>(`${this.baseUrl}/rejectCustomer`, null, { params })
      .pipe(unwrapApi());
  }

  /** Answer the pharmacist's question with text and/or a new photo (P3) */
  reply(id: number, response: string, file: File | null): Observable<PrescriptionResponseDto> {
    const params = new HttpParams().set('id', id);
    const form = new FormData();
    if (response.trim()) form.append('Response', response.trim());
    if (file) form.append('ImageUrl', file);
    return this.http
      .post<ApiResponse<PrescriptionResponseDto>>(`${this.baseUrl}/provideClarification`, form, { params })
      .pipe(unwrapApi());
  }
}

/** A real PrescriptionOrderDetailsDto for this id (not a paged list, not another shape) */
function isDetails(data: unknown, id: number): data is PrescriptionDetailsDto {
  if (!data || typeof data !== 'object') return false;
  const d = data as Partial<PrescriptionDetailsDto> & { items?: unknown };
  return d.id === id && typeof d.status === 'string' && Array.isArray(d.items);
}

/** The API returns ClarificationImageUrl as a relative path (P5) */
export function normalizeDetails(d: PrescriptionDetailsDto): PrescriptionDetailsDto {
  return {
    ...d,
    prescriptionImageUrl: absoluteApiUrl(d.prescriptionImageUrl) ?? '',
    clarificationImageUrl: absoluteApiUrl(d.clarificationImageUrl),
    items: d.items ?? [],
  };
}

function summaryOf(d: PrescriptionDetailsDto): PrescriptionListItemDto {
  return {
    id: d.id,
    status: d.status,
    totalPrice: d.totalPrice,
    createdAt: d.createdAt,
    prescriptionImageUrl: d.prescriptionImageUrl,
    customerName: d.customerName,
    phoneNumber: d.phoneNumber,
    clarificationRespondedAt: d.clarificationRespondedAt,
  };
}
