import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { NEVER, Observable, combineLatest, map, of, switchMap } from 'rxjs';

import { ApiError } from '../../../core/http/api-error';
import { BatchFormValue, MedicineBatchDto, MedicineResponseDto } from '../../../core/models/medicine.model';
import { ToastService } from '../../../core/services/toast.service';
import { LOADING, Loadable, toLoadable } from '../../../core/utils/loadable';
import { injectIsBrowser } from '../../../core/utils/platform';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { StateMessage } from '../../../shared/ui/state-message/state-message.component';
import { AdminMedicineBatchService } from '../data/admin-medicine-batch.service';
import { AdminMedicineService } from '../data/admin-medicine.service';
import { BatchFields, BatchGroup, createBatchGroup, readBatch } from './batch-fields.component';
import { PendingBatchState } from './medicine-form.component';

interface PageData {
  medicine: MedicineResponseDto;
  /** null = new batch */
  batch: MedicineBatchDto | null;
}

/**
 * /admin/medicines/:id/batches/create          — receive a new batch (stock += quantity)
 * /admin/medicines/:id/batches/edit/:batchId    — correct a batch (stock += new - old)
 *
 * Everything comes from the URL, so a refresh or the browser's back/forward keeps the same batch.
 * After saving, back to the medicine page, where the stock is re-read from the backend.
 */
@Component({
  selector: 'app-admin-batch-form',
  imports: [RouterLink, ReactiveFormsModule, TranslatePipe, StateMessage, BatchFields],
  template: `
    @let d = data();
    <div class="head">
      <div class="title-block">
        <a [routerLink]="['/admin/medicines', medicineId()]" class="muted small">‹ {{ d.status === 'ready' ? d.data.medicine.name : ('admin.medicines' | t) }}</a>
        <h1>{{ (isEdit() ? 'batch.editTitle' : 'batch.createTitle') | t }}</h1>
      </div>
    </div>

    @switch (d.status) {
      @case ('loading') {
        <div class="skeleton" style="height: 260px; border-radius: var(--radius-lg); max-width: 760px"></div>
      }
      @case ('error') {
        @if (d.httpStatus === 404) {
          <app-state-message [title]="isEdit() ? 'batch.notFound' : 'medicine.notFound'">
            <a [routerLink]="['/admin/medicines', medicineId()]" class="btn btn-outline">{{ 'admin.back' | t }}</a>
          </app-state-message>
        } @else {
          <app-state-message type="error" title="common.loadError" [message]="d.errorKey">
            <button type="button" class="btn btn-outline" (click)="retry()">{{ 'common.retry' | t }}</button>
          </app-state-message>
        }
      }
      @case ('ready') {
        <form class="panel form-page" (submit)="$event.preventDefault(); save(d.data)" novalidate>
          @if (pendingError() !== null) {
            <div class="alert alert-danger" role="alert">
              {{ 'medicine.pendingBatch' | t }}
              @if (pendingError()) {
                <small class="details" dir="ltr">{{ pendingError() }}</small>
              }
            </div>
          }
          @if (group(); as g) {
            <app-batch-fields [group]="g" idPrefix="batch" [mode]="isEdit() ? 'edit' : 'create'" />
          }
          <p class="muted small">{{ (isEdit() ? 'batch.editQtyNote' : 'batch.stockNote') | t }}</p>

          @if (failure() !== null) {
            <div class="alert alert-danger" role="alert">
              {{ 'admin.actionFailed' | t }}
              @if (failure()) {
                <small class="details" dir="ltr">{{ failure() }}</small>
              }
            </div>
          }
          <div class="confirm">
            <button type="submit" class="btn btn-primary" [disabled]="saving()">{{ (saving() ? 'admin.saving' : 'admin.save') | t }}</button>
            <a class="btn btn-outline" [routerLink]="['/admin/medicines', medicineId()]">{{ 'admin.cancel' | t }}</a>
          </div>
        </form>
      }
    }
  `,
  styleUrls: ['../admin-ui.css'],
  styles: `
    .title-block { display: grid; gap: var(--space-1); }
    .form-page { display: grid; gap: var(--space-4); max-width: 760px; }
  `,
})
export class BatchForm {
  private readonly medicines = inject(AdminMedicineService);
  private readonly batches = inject(AdminMedicineBatchService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly isBrowser = injectIsBrowser();

  /** route params (withComponentInputBinding) */
  readonly id = input.required<string>();
  readonly batchId = input<string>();

  protected readonly medicineId = computed(() => Number(this.id()) || 0);
  private readonly editId = computed(() => (this.batchId() === undefined ? null : Number(this.batchId()) || 0));
  protected readonly isEdit = computed(() => this.editId() !== null);

  protected readonly group = signal<BatchGroup | null>(null);
  protected readonly saving = signal(false);
  protected readonly failure = signal<string | null>(null);
  /** The medicine form saved the medicine but not its first batch: the values come back here */
  protected readonly pendingError = signal<string | null>(null);
  private readonly pending: PendingBatchState | undefined;
  private readonly reload = signal(0);

  protected readonly data = toSignal(
    this.isBrowser
      ? toObservable(computed(() => ({ med: this.medicineId(), batch: this.editId(), r: this.reload() }))).pipe(
          switchMap(({ med, batch }): Observable<Loadable<PageData>> => {
            if (!med || batch === 0) return of({ status: 'error', errorKey: 'common.loadError', httpStatus: 404 } as Loadable<PageData>);
            return toLoadable(
              combineLatest([this.medicines.get(med), batch ? this.batches.get(batch) : of(null)]).pipe(
                map(([medicine, b]) => {
                  // a batch id that belongs to another medicine is "not found" here
                  if (b && b.medicineId !== med) throw new ApiError('Batch not found', 404);
                  this.group.set(this.buildGroup(b));
                  return { medicine, batch: b };
                }),
              ),
            );
          }),
        )
      : NEVER,
    { initialValue: LOADING as Loadable<PageData> },
  );

  constructor() {
    this.pending = inject(Router).currentNavigation()?.extras.state as PendingBatchState | undefined;
    if (this.pending?.pendingBatch) this.pendingError.set(this.pending.batchError || '');
  }

  private buildGroup(batch: MedicineBatchDto | null): BatchGroup {
    const group = createBatchGroup(this.fb, batch ? 'edit' : 'create', batch ?? undefined);
    const p = this.pending?.pendingBatch;
    if (!batch && p) {
      group.setValue({
        batchNumber: p.batchNumber,
        expiryDate: p.expiryDate,
        quantity: String(p.quantity),
        unitCost: p.unitCost !== null ? String(p.unitCost) : '',
      });
      group.markAllAsTouched();
    }
    return group;
  }

  protected save(page: PageData): void {
    const group = this.group();
    if (!group || this.saving()) return;
    if (group.invalid) {
      group.markAllAsTouched();
      return;
    }
    const value = readBatch(group);
    let request$: Observable<unknown>;
    if (page.batch) {
      const changes = diff(page.batch, value);
      if (!Object.keys(changes).length) {
        this.back();
        return;
      }
      request$ = this.batches.update(page.batch.id, changes);
    } else {
      request$ = this.batches.create(page.medicine.id, value);
    }

    this.saving.set(true);
    this.failure.set(null);
    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.show({ type: 'success', key: page.batch ? 'batch.updated' : 'batch.added' });
        this.back();
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.failure.set(err instanceof ApiError && !err.isNetworkError ? err.message : '');
        this.toast.show({ type: 'error', key: err instanceof ApiError && err.isNetworkError ? 'common.serverDown' : 'admin.actionFailed' });
      },
    });
  }

  protected retry(): void {
    this.reload.update((n) => n + 1);
  }

  private back(): void {
    this.router.navigate(['/admin/medicines', this.medicineId()]);
  }
}

/** Only what changed is sent (UpdateMedicineBatchDto: every field optional) */
function diff(batch: MedicineBatchDto, next: BatchFormValue): Partial<BatchFormValue> {
  const changes: Partial<BatchFormValue> = {};
  if (next.batchNumber !== batch.batchNumber) changes.batchNumber = next.batchNumber;
  if (next.expiryDate !== batch.expiryDate.slice(0, 10)) changes.expiryDate = next.expiryDate;
  if (next.quantity !== batch.quantity) changes.quantity = next.quantity;
  // a cost can be added or corrected, not erased (the backend keeps it for past sales)
  if (next.unitCost !== null && next.unitCost !== batch.unitCost) changes.unitCost = next.unitCost;
  return changes;
}
