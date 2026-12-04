import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { NEVER, Observable, combineLatest, map, switchMap } from 'rxjs';

import { ApiError } from '../../../core/http/api-error';
import { MedicineBatchDto, MedicineResponseDto } from '../../../core/models/medicine.model';
import { ToastService } from '../../../core/services/toast.service';
import { LOADING, Loadable, toLoadable } from '../../../core/utils/loadable';
import { fetchAllPages } from '../../../core/utils/paging';
import { injectIsBrowser } from '../../../core/utils/platform';
import { LocalDatePipe } from '../../../shared/pipes/local-date.pipe';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { Price } from '../../../shared/ui/price/price.component';
import { StateMessage } from '../../../shared/ui/state-message/state-message.component';
import { AdminMedicineBatchService } from '../data/admin-medicine-batch.service';
import { AdminMedicineService } from '../data/admin-medicine.service';
import { expiryInfo, stockLabel, stockTone } from './inventory';

interface PageData {
  medicine: MedicineResponseDto;
  /** sorted by expiry date, soonest first */
  batches: MedicineBatchDto[];
}

/**
 * /admin/medicines/:id — the medicine, its stock, and its batches (the ONLY way stock changes).
 * Every batch change reloads the medicine, so the stock shown is always the backend's number.
 */
@Component({
  selector: 'app-admin-medicine-details',
  imports: [RouterLink, TranslatePipe, LocalDatePipe, Price, StateMessage],
  templateUrl: './medicine-details.component.html',
  styleUrls: ['../admin-ui.css', './medicine-details.component.css'],
})
export class MedicineDetails {
  private readonly medicines = inject(AdminMedicineService);
  private readonly batchesApi = inject(AdminMedicineBatchService);
  private readonly toast = inject(ToastService);
  private readonly isBrowser = injectIsBrowser();

  readonly id = input.required<string>();
  protected readonly medicineId = computed(() => Number(this.id()) || 0);

  private readonly reload = signal(0);

  protected readonly data = toSignal(
    this.isBrowser
      ? toObservable(computed(() => ({ id: this.medicineId(), r: this.reload() }))).pipe(
          switchMap(({ id }): Observable<Loadable<PageData>> =>
            toLoadable(
              combineLatest([
                this.medicines.get(id),
                fetchAllPages((pageIndex) => this.batchesApi.list({ pageIndex, pageSize: 100, medicineId: id, sort: 'expirydate' })),
              ]).pipe(
                map(([medicine, batches]) => ({
                  medicine,
                  // soonest expiry first (don't depend on the server's sort)
                  batches: [...batches.items].sort((a, b) => a.expiryDate.localeCompare(b.expiryDate)),
                })),
              ),
            ),
          ),
        )
      : NEVER,
    { initialValue: LOADING },
  );

  /** Numbers for the summary cards */
  protected readonly summary = computed(() => {
    const d = this.data();
    if (d.status !== 'ready') return null;
    const batches = d.data.batches;
    const infos = batches.map((b) => ({ b, info: expiryInfo(b.expiryDate) }));
    const batchTotal = batches.reduce((sum, b) => sum + b.quantity, 0);
    const usable = infos.filter((x) => x.info.state !== 'expired');
    return {
      batchTotal,
      expiredQty: infos.filter((x) => x.info.state === 'expired').reduce((s, x) => s + x.b.quantity, 0),
      expiringQty: infos.filter((x) => x.info.state === 'expiring').reduce((s, x) => s + x.b.quantity, 0),
      nextExpiry: usable.length ? usable[0].b.expiryDate : null,
      /**
       * Sales now consume batches (M3), so stock = batch total. A difference comes from older data
       * (sales confirmed before that change) or a manual edit: the admin can repair it.
       */
      mismatch: batchTotal !== d.data.medicine.stock,
      /** Batches still in stock without a purchase cost: their sales can't count in the profit */
      uncosted: batches.filter((b) => b.quantity > 0 && b.unitCost === null).length,
    };
  });

  // ---------- delete / repair ----------
  protected readonly confirmDeleteId = signal<number | null>(null);
  protected readonly confirmSync = signal(false);
  protected readonly busy = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly expiryInfo = expiryInfo;
  protected readonly stockTone = stockTone;
  protected readonly stockLabel = stockLabel;

  /** Old data (sales before batches were consumed, or manual edits): make the stock = the batch total */
  protected syncStock(): void {
    if (this.busy()) return;
    this.run(this.batchesApi.syncStock(this.medicineId()), 'medicine.stockSynced', () => this.confirmSync.set(false));
  }

  protected remove(batch: MedicineBatchDto): void {
    if (this.busy()) return;
    this.run(this.batchesApi.delete(batch.id), 'batch.deleted', () => this.confirmDeleteId.set(null));
  }

  protected retry(): void {
    this.reload.update((n) => n + 1);
  }

  /** Runs a batch command, then reloads medicine + batches (the stock comes back from the backend) */
  private run(request$: Observable<unknown>, successKey: 'batch.deleted' | 'medicine.stockSynced', done: () => void): void {
    this.busy.set(true);
    this.formError.set(null);
    request$.subscribe({
      next: () => {
        this.busy.set(false);
        done();
        this.toast.show({ type: 'success', key: successKey });
        this.reload.update((n) => n + 1);
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.formError.set(err instanceof ApiError ? (err.isNetworkError ? '' : err.message) : '');
        this.toast.show({ type: 'error', key: err instanceof ApiError && err.isNetworkError ? 'common.serverDown' : 'admin.actionFailed' });
      },
    });
  }
}
