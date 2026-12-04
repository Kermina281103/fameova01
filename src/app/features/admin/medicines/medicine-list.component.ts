import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { NEVER, catchError, of, switchMap } from 'rxjs';

import { ApiError } from '../../../core/http/api-error';
import { MedicineResponseDto, MedicineSort } from '../../../core/models/medicine.model';
import { ToastService } from '../../../core/services/toast.service';
import { LOADING, toLoadable } from '../../../core/utils/loadable';
import { injectIsBrowser } from '../../../core/utils/platform';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { Pagination } from '../../../shared/ui/pagination/pagination.component';
import { Price } from '../../../shared/ui/price/price.component';
import { StateMessage } from '../../../shared/ui/state-message/state-message.component';
import { AdminCategoryService } from '../data/admin-category.service';
import { AdminMedicineService } from '../data/admin-medicine.service';
import { stockLabel, stockTone } from './inventory';

const PAGE_SIZE = 12;
const SORTS: MedicineSort[] = ['', 'namedesc', 'price', 'pricedesc', 'stockdesc'];

/** /admin/medicines?search=&categoryId=&rx=yes|no&sort=&page= */
@Component({
  selector: 'app-admin-medicine-list',
  imports: [RouterLink, TranslatePipe, Pagination, Price, StateMessage],
  templateUrl: './medicine-list.component.html',
  styleUrls: ['../admin-ui.css'],
})
export class MedicineList {
  private readonly service = inject(AdminMedicineService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly isBrowser = injectIsBrowser();

  readonly search = input<string>();
  readonly categoryId = input<string>();
  readonly rx = input<string>();
  readonly sort = input<string>();
  readonly page = input<string>();

  protected readonly pageIndex = computed(() => Math.max(1, Number(this.page()) || 1));
  protected readonly sortValue = computed<MedicineSort>(() => {
    const s = (this.sort() ?? '') as MedicineSort;
    return SORTS.includes(s) ? s : '';
  });
  protected readonly categoryValue = computed(() => Number(this.categoryId()) || null);
  protected readonly rxValue = computed(() => (this.rx() === 'yes' ? true : this.rx() === 'no' ? false : null));

  private readonly reload = signal(0);

  protected readonly result = toSignal(
    this.isBrowser
      ? toObservable(
          computed(() => ({
            search: this.search() ?? '',
            categoryId: this.categoryValue(),
            requiresPrescription: this.rxValue(),
            sort: this.sortValue(),
            page: this.pageIndex(),
            r: this.reload(),
          })),
        ).pipe(
          switchMap((q) =>
            toLoadable(
              this.service.list({
                pageIndex: q.page,
                pageSize: PAGE_SIZE,
                search: q.search,
                categoryId: q.categoryId,
                requiresPrescription: q.requiresPrescription,
                sort: q.sort,
              }),
            ),
          ),
        )
      : NEVER,
    { initialValue: LOADING },
  );

  protected readonly categories = toSignal(
    this.isBrowser ? inject(AdminCategoryService).all().pipe(catchError(() => of([]))) : NEVER,
    { initialValue: [] },
  );

  protected readonly confirmDelete = signal<number | null>(null);
  protected readonly busyId = signal<number | null>(null);
  protected readonly skeletons = [1, 2, 3, 4, 5];
  protected readonly stockTone = stockTone;
  protected readonly stockLabel = stockLabel;

  protected applySearch(value: string): void {
    this.navigate({ search: value.trim() || null, page: null });
  }

  protected setFilter(name: 'categoryId' | 'rx' | 'sort', value: string): void {
    this.navigate({ [name]: value || null, page: null });
  }

  protected goToPage(page: number): void {
    this.navigate({ page: page > 1 ? page : null });
  }

  protected remove(medicine: MedicineResponseDto): void {
    if (this.busyId()) return;
    this.busyId.set(medicine.id);
    this.service.delete(medicine.id).subscribe({
      next: () => {
        this.busyId.set(null);
        this.confirmDelete.set(null);
        this.toast.show({ type: 'info', key: 'admin.deleted' });
        this.reload.update((n) => n + 1);
      },
      error: (err: unknown) => {
        this.busyId.set(null);
        this.confirmDelete.set(null);
        this.toast.show({ type: 'error', key: err instanceof ApiError && err.status === 0 ? 'common.serverDown' : 'admin.actionFailed' });
      },
    });
  }

  protected retry(): void {
    this.reload.update((n) => n + 1);
  }

  private navigate(params: Record<string, string | number | null>): void {
    this.router.navigate([], { queryParams: params, queryParamsHandling: 'merge' });
  }
}
