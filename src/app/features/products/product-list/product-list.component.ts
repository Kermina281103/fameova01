import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { NEVER, catchError, of, switchMap } from 'rxjs';

import { ProductQuery, ProductSort } from '../../../core/models/product.model';
import { TranslationKey } from '../../../core/i18n/translations';
import { CategoryService } from '../../../core/services/category.service';
import { ProductService } from '../../../core/services/product.service';
import { LOADING, toLoadable } from '../../../core/utils/loadable';
import { injectIsBrowser } from '../../../core/utils/platform';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { Breadcrumb, BreadcrumbItem } from '../../../shared/ui/breadcrumb/breadcrumb.component';
import { Pagination } from '../../../shared/ui/pagination/pagination.component';
import { ProductCardSkeleton } from '../../../shared/ui/product-card-skeleton/product-card-skeleton.component';
import { StateMessage } from '../../../shared/ui/state-message/state-message.component';
import { ProductCard } from '../../../shared/ui/product-card/product-cart.component';

const PAGE_SIZE = 12;

const SORT_OPTIONS: { value: ProductSort; key: TranslationKey }[] = [
  { value: '', key: 'products.sortDefault' },
  { value: 'namedesc', key: 'products.sortNameDesc' },
  { value: 'price', key: 'products.sortPrice' },
  { value: 'pricedesc', key: 'products.sortPriceDesc' },
];

@Component({
  selector: 'app-product-list',
  imports: [RouterLink, TranslatePipe, Breadcrumb, Pagination, ProductCard, ProductCardSkeleton, StateMessage],
  templateUrl: './product-list.component.html',
  styleUrl: './product-list.component.css',
})
export class ProductList {
  private readonly router = inject(Router);
  private readonly productService = inject(ProductService);
  private readonly categoryService = inject(CategoryService);
  private readonly isBrowser = injectIsBrowser();

  // ---------- URL query params (bound by withComponentInputBinding) ----------
  //   /products?search=cream&categoryId=3&sort=price&page=2
  readonly search = input<string>();
  readonly categoryId = input<string>();
  readonly sort = input<string>();
  readonly page = input<string>();

  protected readonly sortOptions = SORT_OPTIONS;
  protected readonly skeletons = Array.from({ length: 8 }, (_, i) => i);
  protected readonly breadcrumb: BreadcrumbItem[] = [{ key: 'nav.home', url: '/' }, { key: 'nav.products' }];

  /** The request we send, built from the URL. Invalid values fall back to defaults. */
  protected readonly query = computed<ProductQuery>(() => ({
    pageIndex: toPositiveInt(this.page()) ?? 1,
    pageSize: PAGE_SIZE,
    search: this.search()?.trim() ?? '',
    categoryId: toPositiveInt(this.categoryId()),
    sort: toSort(this.sort()),
  }));

  private readonly reloadCounter = signal(0);

  /** Products page: loading -> ready / error. Runs again when the URL (query) changes. */
  protected readonly result = toSignal(
    this.isBrowser
      ? toObservable(computed(() => ({ query: this.query(), reload: this.reloadCounter() }))).pipe(
          switchMap(({ query }) => toLoadable(this.productService.getProducts(query))),
        )
      : NEVER,
    { initialValue: LOADING },
  );

  /** For the category filter. If it fails, the filter just shows "All categories". */
  protected readonly categories = toSignal(
    this.isBrowser ? this.categoryService.getActiveCategories().pipe(catchError(() => of([]))) : NEVER,
    { initialValue: [] },
  );

  protected readonly activeCategoryName = computed(
    () => this.categories().find((c) => c.id === this.query().categoryId)?.name ?? null,
  );

  protected readonly hasFilters = computed(() => {
    const q = this.query();
    return !!q.search || !!q.categoryId || !!q.sort;
  });

  // ---------- actions: they only change the URL; the URL change reloads the data ----------

  protected applySearch(term: string): void {
    this.updateUrl({ search: term.trim() || null, page: null });
  }

  protected applyCategory(value: string): void {
    this.updateUrl({ categoryId: value || null, page: null });
  }

  protected applySort(value: string): void {
    this.updateUrl({ sort: value || null, page: null });
  }

  protected goToPage(page: number): void {
    this.updateUrl({ page: page > 1 ? page : null });
  }

  protected clearFilters(): void {
    this.router.navigate(['/products']);
  }

  protected retry(): void {
    this.reloadCounter.update((n) => n + 1);
  }

  /** null removes the param from the URL; other params are kept (merge) */
  private updateUrl(params: Record<string, string | number | null>): void {
    this.router.navigate(['/products'], { queryParams: params, queryParamsHandling: 'merge' });
  }
}

function toPositiveInt(value: string | undefined): number | null {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function toSort(value: string | undefined): ProductSort {
  return SORT_OPTIONS.some((o) => o.value === value) ? (value as ProductSort) : '';
}