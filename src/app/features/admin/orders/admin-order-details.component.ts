import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { NEVER, of, switchMap } from 'rxjs';

import { ApiError } from '../../../core/http/api-error';
import { TranslationKey } from '../../../core/i18n/translations';
import { orderSourceKey, paymentMethodKey } from '../../../core/models/order-labels';
import { OrderDetailsDto, adminOrderRules } from '../../../core/models/order.model';
import { ToastService } from '../../../core/services/toast.service';
import { LOADING, Loadable, toLoadable } from '../../../core/utils/loadable';
import { injectIsBrowser } from '../../../core/utils/platform';
import { LocalDatePipe } from '../../../shared/pipes/local-date.pipe';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { Price } from '../../../shared/ui/price/price.component';
import { StateMessage } from '../../../shared/ui/state-message/state-message.component';
import { StatusBadge } from '../../../shared/ui/status-badge/status-badge.component';
import { AdminOrderAction, AdminOrderService } from '../data/admin-order.service';

/** Actions that can't be undone: asked twice */
type RiskyAction = Extract<AdminOrderAction, 'refuseDelivery' | 'cancelByAdmin' | 'markRefunded'>;

const DONE: Record<AdminOrderAction, TranslationKey> = {
  ship: 'adminOrder.shipped',
  deliver: 'adminOrder.delivered',
  refuseDelivery: 'adminOrder.refused',
  cancelByAdmin: 'adminOrder.cancelled',
  markRefunded: 'adminOrder.refunded',
  prepare: 'ful.prepared',
  completeSale: 'ful.saleCompleted',
};

/**
 * /admin/orders/:id — GET /api/Order/getWithId?id=
 * Status actions: POST /api/Order/ship | deliver | refuseDelivery | cancelByAdmin | markRefunded
 */
@Component({
  selector: 'app-admin-order-details',
  imports: [RouterLink, TranslatePipe, LocalDatePipe, Price, StateMessage, StatusBadge],
  templateUrl: './admin-order-details.html',
  styleUrls: ['../admin-ui.css', './admin-order-details.css'],
})
export class AdminOrderDetails {
  private readonly service = inject(AdminOrderService);
  private readonly toast = inject(ToastService);
  private readonly isBrowser = injectIsBrowser();

  readonly id = input.required<string>();
  private readonly orderId = computed(() => Number(this.id()) || null);
  private readonly reload = signal(0);

  protected readonly state = toSignal(
    this.isBrowser
      ? toObservable(computed(() => ({ id: this.orderId(), r: this.reload() }))).pipe(
          switchMap(({ id }) =>
            id
              ? toLoadable(this.service.get(id))
              : of<Loadable<OrderDetailsDto>>({ status: 'error', errorKey: 'orders.notFound', httpStatus: 404 }),
          ),
        )
      : NEVER,
    { initialValue: LOADING },
  );

  protected readonly methodKey = paymentMethodKey;
  protected readonly sourceKey = orderSourceKey;

  protected readonly rules = adminOrderRules;
  protected readonly busy = signal(false);
  protected readonly confirming = signal<RiskyAction | null>(null);
  /** null = no error; otherwise the translation key to show (+ server text if any) */
  protected readonly failureKey = signal<TranslationKey | null>(null);
  protected readonly failureText = signal('');

  protected confirmKey(action: RiskyAction, order: OrderDetailsDto): TranslationKey {
    if (action === 'cancelByAdmin') return order.paymentStatus === 'Paid' ? 'adminOrder.confirmCancelPaid' : 'adminOrder.confirmCancel';
    return action === 'refuseDelivery' ? 'adminOrder.confirmRefuse' : 'adminOrder.confirmRefunded';
  }

  protected act(action: AdminOrderAction): void {
    const id = this.orderId();
    if (!id || this.busy()) return;
    this.busy.set(true);
    this.failureKey.set(null);
    this.service.act(action, id).subscribe({
      next: () => {
        this.busy.set(false);
        this.confirming.set(null);
        this.toast.show({ type: 'success', key: DONE[action] });
        this.reload.update((n) => n + 1);
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.confirming.set(null);
        const status = err instanceof ApiError ? err.status : -1;
        // 404/405 on these routes = the backend running here doesn't have the new endpoints yet
        this.failureKey.set(
          status === 404 || status === 405 ? 'adminOrder.notDeployed' : status === 0 ? 'common.serverDown' : 'admin.actionFailed',
        );
        this.failureText.set(err instanceof ApiError && status !== 404 && status !== 405 ? err.message : '');
        this.reload.update((n) => n + 1); // show the real current status
      },
    });
  }

  protected retry(): void {
    this.reload.update((n) => n + 1);
  }
}