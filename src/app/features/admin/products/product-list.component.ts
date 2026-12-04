import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { NEVER, catchError, of, switchMap, tap } from 'rxjs';

import { ApiError } from '../../../core/http/api-error';
import { ProductResponseDto, ProductSort } from '../../../core/models/product.model';
import { ToastService } from '../../../core/services/toast.service';
import { LOADING, toLoadable } from '../../../core/utils/loadable';
import { injectIsBrowser } from '../../../core/utils/platform';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { Pagination } from '../../../shared/ui/pagination/pagination.component';
import { Price } from '../../../shared/ui/price/price.component';
import { StateMessage } from '../../../shared/ui/state-message/state-message.component';
import { AdminCategoryService } from '../data/admin-category.service';
import { AdminProductService } from '../data/admin-product.service';
import { StockEditor } from './stock-editor.component';

const PAGE_SIZE = 12;
const SORTS: ProductSort[] = ['', 'namedesc', 'price', 'pricedesc'];

/** /admin/products?search=&categoryId=&sort=&page= */
@Component({
  selector: 'app-admin-product-list',
  imports: [RouterLink, TranslatePipe, Pagination, Price, StateMessage, StockEditor],
  templateUrl: './product-list.component.html',
  styleUrls: ['../admin-ui.css'],
})
export class ProductList {
  private readonly service = inject(AdminProductService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly isBrowser = injectIsBrowser();

  readonly search = input<string>();
  readonly categoryId = input<string>();
  readonly sort = input<string>();
  readonly page = input<string>();

  protected readonly pageIndex = computed(() => Math.max(1, Number(this.page()) || 1));
  protected readonly sortValue = computed<ProductSort>(() => {
    const s = (this.sort() ?? '') as ProductSort;
    return SORTS.includes(s) ? s : '';
  });
  protected readonly categoryValue = computed(() => Number(this.categoryId()) || null);

  private readonly reload = signal(0);

  /** Products changed in place (stock) without reloading the whole page */
  protected readonly patched = signal<Record<number, ProductResponseDto>>({});

  protected readonly result = toSignal(
    this.isBrowser
      ? toObservable(
          computed(() => ({
            search: this.search() ?? '',
            categoryId: this.categoryValue(),
            sort: this.sortValue(),
            page: this.pageIndex(),
            r: this.reload(),
          })),
        ).pipe(
          tap(() => this.patched.set({})),
          switchMap((q) =>
            toLoadable(
              this.service.list({ pageIndex: q.page, pageSize: PAGE_SIZE, search: q.search, categoryId: q.categoryId, sort: q.sort }),
            ),
          ),
        )
      : NEVER,
    { initialValue: LOADING },
  );

  /** For the category filter. An error just leaves the list empty (the table still works). */
  protected readonly categories = toSignal(
    this.isBrowser ? inject(AdminCategoryService).all().pipe(catchError(() => of([]))) : NEVER,
    { initialValue: [] },
  );

  protected readonly stockFor = signal<number | null>(null);
  protected readonly confirmDelete = signal<number | null>(null);
  protected readonly busyId = signal<number | null>(null);
  protected readonly skeletons = [1, 2, 3, 4, 5];

  protected applySearch(value: string): void {
    this.navigate({ search: value.trim() || null, page: null });
  }

  protected setCategory(value: string): void {
    this.navigate({ categoryId: value || null, page: null });
  }

  protected setSort(value: string): void {
    this.navigate({ sort: value || null, page: null });
  }

  protected goToPage(page: number): void {
    this.navigate({ page: page > 1 ? page : null });
  }

  protected onStockUpdated(product: ProductResponseDto): void {
    this.patched.update((map) => ({ ...map, [product.id]: product }));
    this.stockFor.set(null);
    this.toast.show({ type: 'success', key: 'admin.stockUpdated', params: { n: product.stock } });
  }

  protected remove(product: ProductResponseDto): void {
    if (this.busyId()) return;
    this.busyId.set(product.id);
    this.service.delete(product.id).subscribe({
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