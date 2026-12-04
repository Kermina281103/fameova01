import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { NEVER, switchMap } from 'rxjs';

import { ORDER_STATUS_KEYS, PAYMENT_METHOD_KEYS, PAYMENT_STATUS_KEYS } from '../../../core/models/order-labels';
import { OrderStatus, PaymentMethod, PaymentStatus } from '../../../core/models/order.model';
import { LOADING, toLoadable } from '../../../core/utils/loadable';
import { injectIsBrowser } from '../../../core/utils/platform';
import { LocalDatePipe } from '../../../shared/pipes/local-date.pipe';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { Pagination } from '../../../shared/ui/pagination/pagination.component';
import { Price } from '../../../shared/ui/price/price.component';
import { StateMessage } from '../../../shared/ui/state-message/state-message.component';
import { StatusBadge } from '../../../shared/ui/status-badge/status-badge.component';
import { AdminOrderSort } from '../data/admin.models';
import { AdminOrderService } from '../data/admin-order.service';

const PAGE_SIZE = 15;
const ORDER_STATUSES: OrderStatus[] = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Returned'];
const PAYMENT_STATUSES: PaymentStatus[] = ['Pending', 'Paid', 'Failed', 'Refunded'];
const PAYMENT_METHODS: PaymentMethod[] = ['CashOnDelivery', 'Card'];
const SORTS: AdminOrderSort[] = ['', 'total', 'totaldesc', 'orderstatus', 'paymentstatus'];

/** Only accept values the backend knows; anything else from the URL is ignored */
function oneOf<T extends string>(value: string | undefined, allowed: readonly T[]): T | null {
  return allowed.includes(value as T) ? (value as T) : null;
}

/** /admin/orders?orderStatus=&paymentStatus=&paymentMethod=&customerId=&search=&sort=&page= */
@Component({
  selector: 'app-admin-order-list',
  imports: [RouterLink, TranslatePipe, LocalDatePipe, Pagination, Price, StateMessage, StatusBadge],
  templateUrl: './admin-order-list.component.html',
  styleUrls: ['../admin-ui.css'],
})
export class AdminOrderList {
  private readonly service = inject(AdminOrderService);
  private readonly router = inject(Router);
  private readonly isBrowser = injectIsBrowser();

  readonly orderStatus = input<string>();
  readonly paymentStatus = input<string>();
  readonly paymentMethod = input<string>();
  readonly customerId = input<string>();
  readonly search = input<string>();
  readonly sort = input<string>();
  readonly page = input<string>();

  protected readonly orderStatuses = ORDER_STATUSES;
  protected readonly paymentStatuses = PAYMENT_STATUSES;
  protected readonly paymentMethods = PAYMENT_METHODS;
  protected readonly orderKeys = ORDER_STATUS_KEYS;
  protected readonly paymentKeys = PAYMENT_STATUS_KEYS;
  protected readonly methodKeys = PAYMENT_METHOD_KEYS;
  protected readonly skeletons = [1, 2, 3, 4, 5];

  /** Everything the request needs, cleaned, in ONE computed */
  protected readonly query = computed(() => ({
    pageIndex: Math.max(1, Number(this.page()) || 1),
    pageSize: PAGE_SIZE,
    orderStatus: oneOf(this.orderStatus(), ORDER_STATUSES),
    paymentStatus: oneOf(this.paymentStatus(), PAYMENT_STATUSES),
    paymentMethod: oneOf(this.paymentMethod(), PAYMENT_METHODS),
    customerId: Number(this.customerId()) || null,
    search: this.search() ?? '',
    sort: oneOf(this.sort(), SORTS) ?? '',
  }));

  private readonly reload = signal(0);

  protected readonly result = toSignal(
    this.isBrowser
      ? toObservable(computed(() => ({ q: this.query(), r: this.reload() }))).pipe(
          switchMap(({ q }) => toLoadable(this.service.list(q))),
        )
      : NEVER,
    { initialValue: LOADING },
  );

  protected setFilter(name: string, value: string): void {
    this.router.navigate([], { queryParams: { [name]: value.trim() || null, page: null }, queryParamsHandling: 'merge' });
  }

  protected goToPage(page: number): void {
    this.router.navigate([], { queryParams: { page: page > 1 ? page : null }, queryParamsHandling: 'merge' });
  }

  protected retry(): void {
    this.reload.update((n) => n + 1);
  }
}