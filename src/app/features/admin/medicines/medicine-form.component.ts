import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { NEVER, Observable, combineLatest, map, of, switchMap } from 'rxjs';

import { BACKEND_FEATURES } from '../../../core/config/backend-features';
import { ApiError } from '../../../core/http/api-error';
import { CategoryResponseDto } from '../../../core/models/category.model';
import { BatchFormValue, MedicineFormValue, MedicineResponseDto } from '../../../core/models/medicine.model';
import { ToastService } from '../../../core/services/toast.service';
import { LOADING, Loadable, toLoadable } from '../../../core/utils/loadable';
import { injectIsBrowser } from '../../../core/utils/platform';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { StateMessage } from '../../../shared/ui/state-message/state-message.component';
import { errorMessage } from '../../auth/validation';
import { AdminCategoryService } from '../data/admin-category.service';
import { AdminMedicineService } from '../data/admin-medicine.service';
import { ImagePicker } from '../image-picker/image-picker.component';
import { BatchFields, createBatchGroup, readBatch } from './batch-fields.component';

interface PageData {
  categories: CategoryResponseDto[];
  /** null = new medicine */
  medicine: MedicineResponseDto | null;
}

/** State handed to the batch page when the medicine was saved but its batch was not */
export interface PendingBatchState {
  pendingBatch: BatchFormValue;
  batchError: string;
}

const WHOLE = /^\d+$/;

/** Suggestions only: DosageForm is free text in the backend */
export const DOSAGE_FORMS = ['Tablet', 'Capsule', 'Syrup', 'Suspension', 'Cream', 'Ointment', 'Gel', 'Drops', 'Injection', 'Spray', 'Sachet', 'Suppository'];

/**
 * /admin/medicines/new        -> POST /api/Medicine (+ its first MedicineBatch)
 * /admin/medicines/:id/edit   -> PUT  /api/Medicine/{id}   (stock is managed on the batches page)
 */
@Component({
  selector: 'app-admin-medicine-form',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, StateMessage, ImagePicker, BatchFields],
  templateUrl: './medicine-form.component.html',
  styleUrls: ['../admin-ui.css'],
})
export class MedicineForm {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly medicines = inject(AdminMedicineService);
  private readonly categoriesApi = inject(AdminCategoryService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly isBrowser = injectIsBrowser();

  readonly id = input<string>();
  protected readonly medicineId = computed(() => Number(this.id()) || null);
  protected readonly isEdit = computed(() => this.medicineId() !== null);
  protected readonly atomic = BACKEND_FEATURES.medicineInitialBatchAtomic;
  protected readonly dosageForms = DOSAGE_FORMS;

  private readonly reload = signal(0);

  protected readonly data = toSignal(
    this.isBrowser
      ? toObservable(computed(() => ({ id: this.medicineId(), r: this.reload() }))).pipe(
          switchMap(({ id }): Observable<Loadable<PageData>> =>
            toLoadable(
              combineLatest([this.categoriesApi.all(), id ? this.medicines.get(id) : of(null)]).pipe(
                map(([categories, medicine]) => ({ categories, medicine })),
              ),
            ),
          ),
        )
      : NEVER,
    { initialValue: LOADING },
  );

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(150)]],
    price: ['', [Validators.required, Validators.pattern(/^(?!0+(\.0+)?$)\d+(\.\d{1,2})?$/)]],
    categoryId: ['', [Validators.required]],
    dosageForm: ['', [Validators.required, Validators.maxLength(100)]],
    concentration: ['', [Validators.required, Validators.maxLength(50)]],
    activeIngredient: ['', [Validators.maxLength(200)]],
    requiresPrescription: [false],
    description: ['', [Validators.maxLength(1000)]],
    productGroupId: ['', [Validators.pattern(WHOLE)]],
    variantLabel: ['', [Validators.maxLength(50)]],
  });

  /** Initial stock: only on create */
  protected readonly addBatch = signal(true);
  protected readonly batch = createBatchGroup(this.fb, 'create');

  protected readonly image = signal<File | null>(null);
  protected readonly saving = signal(false);
  protected readonly failure = signal<string | null>(null);
  protected readonly errorMessage = errorMessage;

  constructor() {
    effect(() => {
      const d = this.data();
      if (d.status !== 'ready' || !d.data.medicine) return;
      const m = d.data.medicine;
      untracked(() => {
        const category = d.data.categories.find((c) => c.name === m.categoryName);
        this.form.patchValue({
          name: m.name,
          price: String(m.price),
          categoryId: category ? String(category.id) : '',
          dosageForm: m.dosageForm ?? '',
          concentration: m.concentration ?? '',
          activeIngredient: m.activeIngredient ?? '',
          requiresPrescription: m.requiresPrescription,
          description: m.description ?? '',
          variantLabel: m.variantLabel ?? '',
        });
      });
    });
  }

  protected submit(): void {
    const withBatch = !this.isEdit() && this.addBatch();
    if (this.form.invalid || (withBatch && this.batch.invalid)) {
      this.form.markAllAsTouched();
      if (withBatch) this.batch.markAllAsTouched();
      return;
    }
    if (this.saving()) return;

    this.saving.set(true);
    this.failure.set(null);

    const v = this.form.getRawValue();
    const value: MedicineFormValue = {
      name: v.name,
      price: Number(v.price),
      categoryId: Number(v.categoryId),
      dosageForm: v.dosageForm,
      concentration: v.concentration,
      activeIngredient: v.activeIngredient,
      requiresPrescription: v.requiresPrescription,
      description: v.description,
      productGroupId: v.productGroupId === '' ? null : Number(v.productGroupId),
      variantLabel: v.variantLabel,
      image: this.image(),
    };

    const id = this.medicineId();
    if (id) {
      this.medicines.update(id, value).subscribe({
        next: () => {
          this.toast.show({ type: 'success', key: 'admin.saved' });
          this.router.navigate(['/admin/medicines', id]);
        },
        error: (err: unknown) => this.fail(err),
      });
      return;
    }

    const batchValue = withBatch ? readBatch(this.batch) : null;
    this.medicines.createWithInitialBatch(value, batchValue).subscribe({
      next: ({ medicine, batchError }) => {
        if (batchError && batchValue) {
          // The medicine exists, its stock does not: say so and let the admin retry the batch there
          const state: PendingBatchState = {
            pendingBatch: batchValue,
            batchError: batchError instanceof ApiError ? batchError.message : '',
          };
          this.toast.show({ type: 'error', key: 'medicine.batchFailedAfterCreate' }, 6000);
          this.router.navigate(['/admin/medicines', medicine.id, 'batches', 'create'], { state });
          return;
        }
        this.toast.show(
          batchValue
            ? { type: 'success', key: 'medicine.createdWithStock', params: { n: medicine.stock } }
            : { type: 'success', key: 'medicine.createdNoStock' },
        );
        this.router.navigate(['/admin/medicines', medicine.id]);
      },
      error: (err: unknown) => this.fail(err),
    });
  }

  protected retry(): void {
    this.reload.update((n) => n + 1);
  }

  private fail(err: unknown): void {
    this.saving.set(false);
    this.failure.set(err instanceof ApiError ? err.message : '');
  }
}
