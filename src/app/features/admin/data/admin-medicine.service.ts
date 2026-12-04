import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, switchMap } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { BACKEND_FEATURES } from '../../../core/config/backend-features';
import { ApiResponse, PagedResult } from '../../../core/http/api-model';
import { unwrapApi } from '../../../core/http/unwrap-api';
import {
  BatchFormValue,
  MedicineBatchDto,
  MedicineFormValue,
  MedicineQuery,
  MedicineResponseDto,
} from '../../../core/models/medicine.model';
import { cleanParams } from './admin.models';
import { AdminMedicineBatchService } from './admin-medicine-batch.service';

/** Result of "create medicine + its first batch" */
export interface MedicineCreated {
  medicine: MedicineResponseDto;
  /** The batch saved with it (null when no batch was requested, or when it was saved atomically) */
  batch: MedicineBatchDto | null;
  /** The medicine WAS created but its batch was refused (two-step mode only) */
  batchError: unknown | null;
}

/**
 * MedicineController — Admin role.
 *   GET    /api/Medicine?search&categoryId&requiresPrescription&sort&pageIndex&pageSize
 *   GET    /api/Medicine/{id}
 *   POST   /api/Medicine          (multipart CreateMedicineDto)
 *   PUT    /api/Medicine/{id}     (multipart UpdateMedicineDto, every field optional)
 *   DELETE /api/Medicine/{id}
 *
 * Stock is NEVER sent: it only changes through MedicineBatch (see AdminMedicineBatchService).
 */
@Injectable({ providedIn: 'root' })
export class AdminMedicineService {
  private readonly http = inject(HttpClient);
  private readonly batches = inject(AdminMedicineBatchService);
  private readonly baseUrl = `${environment.apiUrl}/Medicine`;

  list(query: MedicineQuery): Observable<PagedResult<MedicineResponseDto>> {
    const { requiresPrescription, ...rest } = query;
    const params = cleanParams({
      ...rest,
      requiresPrescription: requiresPrescription === null || requiresPrescription === undefined ? null : String(requiresPrescription),
    });
    return this.http
      .get<ApiResponse<PagedResult<MedicineResponseDto>>>(this.baseUrl, { params })
      .pipe(unwrapApi(), map((page) => ({ ...page, items: page.items.map(normalize) })));
  }

  get(id: number): Observable<MedicineResponseDto> {
    return this.http.get<ApiResponse<MedicineResponseDto>>(`${this.baseUrl}/${id}`).pipe(unwrapApi(), map(normalize));
  }

  /**
   * Creates the medicine and (optionally) its first batch.
   *
   * - Backend M1 deployed (BACKEND_FEATURES.medicineInitialBatchAtomic): ONE multipart request,
   *   the backend saves both in one transaction.
   * - Today: two requests. POST /api/Medicine (stock 0), then POST /api/MedicineBatch, which is
   *   the ONLY place where the backend increases the stock (once). If the batch is refused, the
   *   medicine still exists: the caller gets `batchError` and sends the admin to the medicine page
   *   to retry the batch. Never claims the stock was added when it wasn't.
   */
  createWithInitialBatch(value: MedicineFormValue, batch: BatchFormValue | null): Observable<MedicineCreated> {
    if (BACKEND_FEATURES.medicineInitialBatchAtomic) {
      const form = toFormData(value, true);
      if (batch) {
        form.append('InitialBatch.BatchNumber', batch.batchNumber);
        form.append('InitialBatch.ExpiryDate', batch.expiryDate);
        form.append('InitialBatch.Quantity', String(batch.quantity));
        if (batch.unitCost !== null) form.append('InitialBatch.UnitCost', String(batch.unitCost));
      }
      return this.post(form).pipe(map((medicine) => ({ medicine, batch: null, batchError: null })));
    }

    return this.post(toFormData(value, true)).pipe(
      switchMap((medicine): Observable<MedicineCreated> => {
        if (!batch) return of({ medicine, batch: null, batchError: null });
        return this.batches.create(medicine.id, batch).pipe(
          // reload so the stock shown comes from the backend, not from our own addition
          switchMap((saved) =>
            this.get(medicine.id).pipe(
              map((fresh) => ({ medicine: fresh, batch: saved, batchError: null })),
              catchError(() => of({ medicine, batch: saved, batchError: null })),
            ),
          ),
          catchError((batchError: unknown) => of({ medicine, batch: null, batchError })),
        );
      }),
    );
  }

  update(id: number, value: MedicineFormValue): Observable<MedicineResponseDto> {
    return this.http
      .put<ApiResponse<MedicineResponseDto>>(`${this.baseUrl}/${id}`, toFormData(value, false))
      .pipe(unwrapApi(), map(normalize));
  }

  delete(id: number): Observable<void> {
    return this.http.delete<ApiResponse<string>>(`${this.baseUrl}/${id}`).pipe(unwrapApi(), map(() => undefined));
  }

  private post(form: FormData): Observable<MedicineResponseDto> {
    return this.http.post<ApiResponse<MedicineResponseDto>>(this.baseUrl, form).pipe(unwrapApi(), map(normalize));
  }
}

/** Field names of CreateMedicineDto / UpdateMedicineDto */
function toFormData(value: MedicineFormValue, isCreate: boolean): FormData {
  const form = new FormData();
  form.append('Name', value.name.trim());
  form.append('Price', String(value.price));
  form.append('CategoryId', String(value.categoryId));
  form.append('DosageForm', value.dosageForm.trim());
  form.append('Concentration', value.concentration.trim());
  form.append('RequiresPrescription', String(value.requiresPrescription));
  if (value.activeIngredient.trim()) form.append('ActiveIngredient', value.activeIngredient.trim());
  if (value.description.trim()) form.append('Description', value.description.trim());
  if (value.variantLabel.trim()) form.append('VariantLabel', value.variantLabel.trim());
  if (value.productGroupId !== null && (isCreate ? value.productGroupId > 0 : true)) {
    form.append('ProductGroupId', String(value.productGroupId));
  }
  if (value.image) form.append('ImageUrl', value.image);
  return form;
}

function normalize(m: MedicineResponseDto): MedicineResponseDto {
  return { ...m, imageUrl: m.imageUrl || null, variants: m.variants ?? [] };
}
