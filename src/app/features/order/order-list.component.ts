import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { NEVER, switchMap } from 'rxjs';

import { OrderService } from '../../core/services/order.service';
import { LOADING, toLoadable } from '../../core/utils/loadable';
import { injectIsBrowser } from '../../core/utils/platform';
import { LocalDatePipe } from '../../shared/pipes/local-date.pipe';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';
import { Breadcrumb, BreadcrumbItem } from '../../shared/ui/breadcrumb/breadcrumb.component';
import { Pagination } from '../../shared/ui/pagination/pagination.component';
import { Price } from '../../shared/ui/price/price.component';
import { StateMessage } from '../../shared/ui/state-message/state-message.component';
import { StatusBadge } from '../../shared/ui/status-badge/status-badge.component';

const PAGE_SIZE = 10;

/** GET /api/Order/my?pageIndex=&pageSize=   (the user comes from the token) */
@Component({
  selector: 'app-order-list',
  imports: [RouterLink, TranslatePipe, LocalDatePipe, Breadcrumb, Pagination, Price, StateMessage, StatusBadge],
  templateUrl: './order-list.component.html',
  styleUrl: './order-list.component.css',
})
export class OrderList {
  private readonly orders = inject(OrderService);
  private readonly router = inject(Router);
  private readonly isBrowser = injectIsBrowser();

  /** ?page=2 */
  readonly page = input<string>();

  protected readonly breadcrumb: BreadcrumbItem[] = [{ key: 'nav.home', url: '/' }, { key: 'orders.title' }];
  protected readonly skeletons = [1, 2, 3];

  protected readonly pageIndex = computed(() => {
    const n = Number(this.page());
    return Number.isInteger(n) && n > 0 ? n : 1;
  });

  private readonly reload = signal(0);

  protected readonly result = toSignal(
    this.isBrowser
      ? toObservable(computed(() => ({ page: this.pageIndex(), r: this.reload() }))).pipe(
          switchMap(({ page }) => toLoadable(this.orders.getMyOrders(page, PAGE_SIZE))),
        )
      : NEVER,
    { initialValue: LOADING },
  );

  protected goToPage(page: number): void {
    this.router.navigate(['/orders'], { queryParams: { page: page > 1 ? page : null } });
  }

  protected retry(): void {
    this.reload.update((n) => n + 1);
  }
}