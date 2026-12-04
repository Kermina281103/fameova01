import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { NEVER, switchMap } from 'rxjs';

import { ApiError } from '../../../core/http/api-error';
import { CategoryResponseDto } from '../../../core/models/category.model';
import { ToastService } from '../../../core/services/toast.service';
import { LOADING, toLoadable } from '../../../core/utils/loadable';
import { injectIsBrowser } from '../../../core/utils/platform';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { Pagination } from '../../../shared/ui/pagination/pagination.component';
import { StateMessage } from '../../../shared/ui/state-message/state-message.component';
import { AdminCategoryService } from '../data/admin-category.service';

const PAGE_SIZE = 10;

/** /admin/categories?search=&page=  (create / edit happen on their own pages) */
@Component({
  selector: 'app-admin-category-list',
  imports: [RouterLink, TranslatePipe, Pagination, StateMessage],
  templateUrl: './category-list.component.html',
  styleUrls: ['../admin-ui.css'],
})
export class CategoryList implements OnInit {
  private readonly service = inject(AdminCategoryService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly isBrowser = injectIsBrowser();

  // ---- query params (the URL is the source of truth: back button + shareable links work) ----
  readonly search = input<string>();
  readonly page = input<string>();
  /** ?new=1 (old dashboard link): forwards to the create page */
  readonly new = input<string>();

  protected readonly pageIndex = computed(() => Math.max(1, Number(this.page()) || 1));
  private readonly reload = signal(0);

  protected readonly result = toSignal(
    this.isBrowser
      ? toObservable(computed(() => ({ search: this.search() ?? '', page: this.pageIndex(), r: this.reload() }))).pipe(
          switchMap(({ search, page }) => toLoadable(this.service.list({ pageIndex: page, pageSize: PAGE_SIZE, search }))),
        )
      : NEVER,
    { initialValue: LOADING },
  );

  protected readonly confirmDelete = signal<number | null>(null);
  protected readonly busyId = signal<number | null>(null);
  protected readonly skeletons = [1, 2, 3, 4];

  ngOnInit(): void {
    if (this.new()) this.router.navigate(['/admin/categories/create'], { replaceUrl: true });
  }

  protected applySearch(value: string): void {
    this.navigate({ search: value.trim() || null, page: null });
  }

  protected goToPage(page: number): void {
    this.navigate({ page: page > 1 ? page : null });
  }

  protected remove(category: CategoryResponseDto): void {
    if (this.busyId()) return;
    this.busyId.set(category.id);
    this.service.delete(category.id).subscribe({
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
    this.router.navigate([], { queryParams: { ...params, new: null }, queryParamsHandling: 'merge' });
  }
}