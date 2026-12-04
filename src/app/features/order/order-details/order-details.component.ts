import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { NEVER, Observable, of, switchMap } from 'rxjs';

import { ApiError } from '../../../core/http/api-error';
import { TranslationKey } from '../../../core/i18n/translations';
import { OrderDetailsDto, PaymentMethod, canCancel } from '../../../core/models/order.model';
import { OrderService } from '../../../core/services/order.service';
import { PaymentRedirectService } from '../../../core/services/payment-redirect-service';
import { ToastService } from '../../../core/services/toast.service';
import { LOADING, Loadable, toLoadable } from '../../../core/utils/loadable';
import { injectIsBrowser } from '../../../core/utils/platform';
import { LocalDatePipe } from '../../../shared/pipes/local-date.pipe';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { Breadcrumb, BreadcrumbItem } from '../../../shared/ui/breadcrumb/breadcrumb.component';
import { Price } from '../../../shared/ui/price/price.component';
import { StateMessage } from '../../../shared/ui/state-message/state-message.component';
import { StatusBadge } from '../../../shared/ui/status-badge/status-badge.component';
import { paymentMethodKey } from '../../../core/models/order-labels';

/**
 * GET  /api/Order/myWithId?id=
 * POST /api/Order/pay?id=&paymentMethod=   (while order.canBePaid)
 * POST /api/Order/cancel?id=               (while Pending or Processing)
 */
@Component({
  selector: 'app-order-details',
  imports: [RouterLink, TranslatePipe, LocalDatePipe, Breadcrumb, Price, StateMessage, StatusBadge],
  templateUrl: './order-details.component.html',
  styleUrl: './order-details.component.css',
})
export class OrderDetails {
  private readonly orders = inject(OrderService);
  private readonly payment = inject(PaymentRedirectService);
  private readonly toast = inject(ToastService);
  private readonly isBrowser = injectIsBrowser();
   protected readonly methodKey = paymentMethodKey;
  /** /orders/:id */
  readonly id = input.required<string>();
  /** ?placed=1 right after checkout (cash on delivery) */
  readonly placed = input<string>();

  private readonly orderId = computed(() => {
    const n = Number(this.id());
    return Number.isInteger(n) && n > 0 ? n : null;
  });

  private readonly reload = signal(0);
  /** After pay/cancel the backend returns the updated order: we show it directly */
  private readonly updated = signal<OrderDetailsDto | null>(null);

  private readonly loaded = toSignal(
    this.isBrowser
      ? toObservable(computed(() => ({ id: this.orderId(), r: this.reload() }))).pipe(
          switchMap(({ id }): Observable<Loadable<OrderDetailsDto>> =>
            id ? toLoadable(this.orders.getMyOrder(id)) : of({ status: 'error', errorKey: 'orders.notFound', httpStatus: 404 }),
          ),
        )
      : NEVER,
    { initialValue: LOADING },
  );

  /** The latest version of the order: the one returned by an action, or the loaded one */
  protected readonly state = computed<Loadable<OrderDetailsDto>>(() => {
    const u = this.updated();
    return u && u.id === this.orderId() ? { status: 'ready', data: u } : this.loaded();
  });

  protected readonly breadcrumb = computed<BreadcrumbItem[]>(() => [
    { key: 'nav.home', url: '/' },
    { key: 'orders.title', url: '/orders' },
    { text: `#${this.orderId() ?? ''}` },
  ]);

  protected readonly busy = signal(false);
  protected readonly confirmingCancel = signal(false);
  protected readonly actionError = signal<string | null>(null);
  protected readonly canCancel = canCancel;

  /** Typed key for the payment method (the pipe only accepts known keys) */
  
  

  protected pay(order: OrderDetailsDto, method: PaymentMethod): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.actionError.set(null);

    this.orders.pay(order.id, method).subscribe({
      next: (result) => {
        if (method === 'Card' && result.paymentUrl) {
          this.payment.goToPaymob(order.id, result.paymentUrl); // leaves the site
          return;
        }
        this.busy.set(false);
        this.updated.set(result.order);
      },
      error: (err: unknown) => this.fail(err),
    });
  }

  protected cancel(order: OrderDetailsDto): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.actionError.set(null);

    this.orders.cancel(order.id).subscribe({
      next: (result) => {
        this.busy.set(false);
        this.confirmingCancel.set(false);
        this.updated.set(result);
        this.toast.show({ type: 'info', key: 'orders.cancelled' });
      },
      error: (err: unknown) => this.fail(err),
    });
  }

  protected retry(): void {
    this.updated.set(null);
    this.reload.update((n) => n + 1);
  }

  private fail(err: unknown): void {
    this.busy.set(false);
    this.confirmingCancel.set(false);
    this.actionError.set(err instanceof ApiError ? err.message : '');
  }
}