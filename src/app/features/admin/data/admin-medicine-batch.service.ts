import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ApiResponse, PagedResult } from '../../../core/http/api-model';
import { unwrapApi } from '../../../core/http/unwrap-api';
import { BatchFormValue, BatchQuery, MedicineBatchDto } from '../../../core/models/medicine.model';
import { cleanParams } from './admin.models';

/**
 * MedicineBatchController — Admin role. JSON bodies.
 *   GET    /api/MedicineBatch?search&medicineId&sort&pageIndex&pageSize
 *   GET    /api/MedicineBatch/{id}
 *   POST   /api/MedicineBatch          { batchNumber, expiryDate, quantity, medicineId, unitCost? }  -> stock += quantity
 *   PUT    /api/MedicineBatch/{id}     { batchNumber?, expiryDate?, quantity?, unitCost? }          -> stock += (new - old)
 *                                       (a new unitCost also re-costs the sales already made from the batch)
 *   DELETE /api/MedicineBatch/{id}                                                                   -> stock -= quantity
 *   POST   /api/MedicineBatch/sync-stock?medicineId=   Medicine.Stock = sum of its batches (repair old data)
 *
 * The backend changes Medicine.Stock inside the same SaveChanges as the batch,
 * so the frontend never touches the stock itself.
 */
@Injectable({ providedIn: 'root' })
export class AdminMedicineBatchService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/MedicineBatch`;

  list(query: BatchQuery): Observable<PagedResult<MedicineBatchDto>> {
    return this.http
      .get<ApiResponse<PagedResult<MedicineBatchDto>>>(this.baseUrl, { params: cleanParams(query) })
      .pipe(unwrapApi());
  }

  get(id: number): Observable<MedicineBatchDto> {
    return this.http.get<ApiResponse<MedicineBatchDto>>(`${this.baseUrl}/${id}`).pipe(unwrapApi());
  }

  create(medicineId: number, value: BatchFormValue): Observable<MedicineBatchDto> {
    return this.http
      .post<ApiResponse<MedicineBatchDto>>(this.baseUrl, {
        batchNumber: value.batchNumber.trim(),
        expiryDate: value.expiryDate,
        quantity: value.quantity,
        medicineId,
        unitCost: value.unitCost,
      })
      .pipe(unwrapApi());
  }

  /** Repairs old data: the medicine's stock becomes the exact sum of its batches. Returns the new stock. */
  syncStock(medicineId: number): Observable<number> {
    const params = new HttpParams().set('medicineId', medicineId);
    return this.http.post<ApiResponse<number>>(`${this.baseUrl}/sync-stock`, null, { params }).pipe(unwrapApi());
  }

  /** Only changed fields are sent (UpdateMedicineBatchDto: every field optional) */
  update(id: number, changes: Partial<BatchFormValue>): Observable<MedicineBatchDto> {
    const body: Record<string, string | number | null> = {};
    if (changes.batchNumber !== undefined) body['batchNumber'] = changes.batchNumber.trim();
    if (changes.expiryDate !== undefined) body['expiryDate'] = changes.expiryDate;
    if (changes.quantity !== undefined) body['quantity'] = changes.quantity;
    if (changes.unitCost !== undefined && changes.unitCost !== null) body['unitCost'] = changes.unitCost;
    return this.http.put<ApiResponse<MedicineBatchDto>>(`${this.baseUrl}/${id}`, body).pipe(unwrapApi());
  }

  delete(id: number): Observable<void> {
    return this.http.delete<ApiResponse<string>>(`${this.baseUrl}/${id}`).pipe(unwrapApi(), map(() => undefined));
  }
}
