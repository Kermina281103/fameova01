import { Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { NEVER, Observable, catchError, map, of, switchMap } from 'rxjs';

import { ApiError } from '../../../core/http/api-error';
import { TranslationKey } from '../../../core/i18n/translations';
import { OrderDetailsDto } from '../../../core/models/order.model';
import { FULFILLMENT_LABELS, FulfillmentStage, fulfillmentStage } from '../../../core/models/prescription-fulfillment';
import { PrescriptionDetailsDto, PrescriptionItemDto, prescriptionRules } from '../../../core/models/prescription.model';
import { ToastService } from '../../../core/services/toast.service';
import { validDate } from '../../../core/utils/calendar';
import { LOADING, Loadable, toLoadable } from '../../../core/utils/loadable';
import { injectIsBrowser } from '../../../core/utils/platform';
import { LocalDatePipe } from '../../../shared/pipes/local-date.pipe';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { Price } from '../../../shared/ui/price/price.component';
import { RxConversation } from '../../../shared/ui/rx-conversation/rx-conversation.component';
import { RxStages } from '../../../shared/ui/rx-stages/rx-stages.component';
import { RxViewer } from '../../../shared/ui/rx-viewer/rx-viewer.component';
import { StateMessage } from '../../../shared/ui/state-message/state-message.component';
import { StatusBadge } from '../../../shared/ui/status-badge/status-badge.component';
import { AdminMedicineBatchService } from '../data/admin-medicine-batch.service';
import { AdminOrderService } from '../data/admin-order.service';
import { AdminPrescriptionService } from '../data/admin-prescription.service';
import { AdminProductService } from '../data/admin-product.service';
import { AdminRxAlertsService } from '../data/admin-rx-alerts.service';
import { ItemStock, availabilityOf, loadItemStock } from './rx-availability';
import { AddRequest, QtyChange, RxMedicines } from './rx-medicines.component';

interface PageData {
  rx: PrescriptionDetailsDto;
  /** the order created when the customer approved (null before / if unreadable) */
  order: OrderDetailsDto | null;
}

type Confirm = 'prepare' | 'complete' | 'reject' | null;

/**
 * /admin/prescriptions/:id — the pharmacist's split dashboard.
 *   header + stages (Received -> Under review -> Medicines selected -> Customer confirmation -> Preparing -> Sale completed)
 *   left: the prescription (zoom / rotate / full screen) · right: the conversation with the customer
 *   below: medicines (live stock + availability) and the order summary · bottom: the actions of the current stage
 * Every stage comes from persisted data (prescription status, review marker, items, linked order status).
 * "Sale completed" = the linked order is Delivered, done by POST api/Order/completeSale (backend consumes batches).
 */
@Component({
  selector: 'app-admin-prescription-details',
  imports: [RouterLink, TranslatePipe, LocalDatePipe, Price, StateMessage, StatusBadge, RxConversation, RxStages, RxViewer, RxMedicines],
  templateUrl: './admin-prescription-details.component.html',
  styleUrls: ['../admin-ui.css', './admin-prescription-details.component.css', './rx-dashboard.css', './rx-dialog.css', './rx-mobile.css'],
})
export class AdminPrescriptionDetails {
  private readonly service = inject(AdminPrescriptionService);
  private readonly orders = inject(AdminOrderService);
  private readonly products = inject(AdminProductService);
  private readonly batches = inject(AdminMedicineBatchService);
  private readonly toast = inject(ToastService);
  protected readonly rxAlerts = inject(AdminRxAlertsService);
  private readonly isBrowser = injectIsBrowser();

  readonly id = input.required<string>();
  protected readonly rxId = computed(() => Number(this.id()) || 0);
  protected readonly rules = prescriptionRules;
  protected readonly validDate = validDate;
  protected readonly fulfillmentLabels = FULFILLMENT_LABELS;
  protected readonly hintKeys: Record<FulfillmentStage, TranslationKey> = {
    received: 'ful.hint.received',
    review: 'ful.hint.review',
    selected: 'ful.hint.selected',
    awaiting: 'ful.hint.awaiting',
    confirmed: 'ful.hint.confirmed',
    preparing: 'ful.hint.preparing',
    completed: 'ful.hint.completed',
    rejected: 'ful.hint.rejected',
    cancelled: 'ful.hint.cancelled',
  };

  private readonly reload = signal(0);

  protected readonly data = toSignal(
    this.isBrowser
      ? toObservable(computed(() => ({ id: this.rxId(), r: this.reload() }))).pipe(
          switchMap(({ id }): Observable<Loadable<PageData>> =>
            toLoadable(
              this.service.get(id).pipe(
                switchMap((rx) =>
                  rx.orderId
                    ? this.orders.get(rx.orderId).pipe(
                        map((order) => ({ rx, order })),
                        catchError(() => of({ rx, order: null })),
                      )
                    : of({ rx, order: null }),
                ),
              ),
            ),
          ),
        )
      : NEVER,
    { initialValue: LOADING as Loadable<PageData> },
  );

  /** live stock of the selected medicines (real product + batch endpoints), reloaded with the page */
  protected readonly stock = toSignal(
    toObservable(computed(() => {
      const d = this.data();
      return d.status === 'ready' ? d.data.rx.items : null;
    })).pipe(switchMap((items) => (items ? loadItemStock(items, this.products, this.batches).pipe(catchError(() => of(null))) : of(null)))),
    { initialValue: null as Map<number, ItemStock> | null },
  );

  protected readonly stage = computed<FulfillmentStage>(() => {
    const d = this.data();
    if (d.status !== 'ready') return 'received';
    const { rx, order } = d.data;
    return fulfillmentStage({ status: rx.status, reviewStartedAtUtc: rx.reviewStartedAtUtc, itemCount: rx.items.length, orderStatus: order?.orderStatus ?? null });
  });

  /** For a rejection / cancellation: the last stage reached (the timeline stops there) */
  protected readonly stoppedAt = computed<FulfillmentStage>(() => {
    const d = this.data();
    if (d.status !== 'ready') return 'received';
    if (d.data.rx.status === 'RejectedByCustomer') return 'awaiting';
    if (d.data.order) return 'preparing';
    return d.data.rx.items.length ? 'selected' : 'review';
  });

  /** Summary cards (real data: items of the prescription x live stock) */
  protected readonly counts = computed(() => {
    const d = this.data();
    const stock = this.stock();
    if (d.status !== 'ready') return null;
    const items = d.data.rx.items;
    const states = items.map((i) => availabilityOf(i.quantity, stock?.get(i.productId)));
    return {
      selected: items.length,
      available: states.filter((s) => s === 'available').length,
      unavailable: states.filter((s) => s !== null && s !== 'available').length,
      checking: states.some((s) => s === null),
      units: items.reduce((n, i) => n + i.quantity, 0),
      subtotal: items.reduce((n, i) => n + i.price * i.quantity, 0),
    };
  });

  /** Sending to the customer needs at least one medicine and every line fully available */
  protected readonly canSend = computed(() => {
    const c = this.counts();
    return !!c && c.selected > 0 && c.unavailable === 0 && !c.checking;
  });

  // ---------- commands ----------
  protected readonly busy = signal(false);
  protected readonly failure = signal<string | null>(null);
  private readonly failureStatus = signal(0);
  protected readonly failureKey = computed<TranslationKey>(() => {
    const s = this.failureStatus();
    if (s === 0) return 'common.serverDown';
    if (s === 409) return 'ful.conflict';
    if (s === 404 || s === 405) return 'ful.notDeployed';
    return 'admin.actionFailed';
  });
  protected readonly confirm = signal<Confirm>(null);
  protected readonly rejectReason = signal('');
  protected readonly confirmResume = signal(false);

  private readonly chat = viewChild<RxConversation>('chat');
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');

  protected startReview(): void {
    this.run(this.service.startReview(this.rxId()), 'ful.reviewStarted');
  }

  protected askCustomer(): void {
    this.mTabPick.set('chat');
    setTimeout(() => this.chat()?.startQuestion());
  }

  /** Phones: which panel is shown. Default = where the work is (the file first, medicines once chosen) */
  protected readonly mTabPick = signal<'doc' | 'chat' | 'meds' | null>(null);
  protected readonly mTab = computed(() => {
    const pick = this.mTabPick();
    if (pick) return pick;
    const d = this.data();
    return d.status === 'ready' && d.data.rx.items.length ? 'meds' : 'doc';
  });

  protected changeQty(e: QtyChange): void {
    this.run(this.service.updateItem(this.rxId(), e.item.id, e.quantity), 'rxm.qtySaved');
  }

  protected removeItem(item: PrescriptionItemDto): void {
    this.run(this.service.removeItem(this.rxId(), item.id), 'rxAdmin.itemRemoved');
  }

  protected addItem(e: AddRequest): void {
    this.run(this.service.addItem(this.rxId(), e.productId, e.quantity), 'rxAdmin.itemAdded');
  }

  protected sendForApproval(): void {
    if (!this.canSend()) return;
    this.run(this.service.sendForApproval(this.rxId()), 'rxAdmin.sentForApproval');
  }

  protected resume(): void {
    this.confirmResume.set(false);
    this.run(this.service.resume(this.rxId()), 'rxAdmin.resumed');
  }

  protected open(kind: Exclude<Confirm, null>): void {
    this.confirm.set(kind);
    this.rejectReason.set('');
    this.dialog()?.nativeElement.showModal();
  }

  protected close(): void {
    this.dialog()?.nativeElement.close();
    this.confirm.set(null);
  }

  /** The dialog's confirm button: the backend does the work; the page only reloads what it saved */
  protected confirmAction(page: PageData): void {
    const kind = this.confirm();
    if (kind === 'reject') {
      const reason = this.rejectReason().trim();
      if (reason.length < 3) return;
      this.run(this.service.reject(this.rxId(), reason), 'rxAdmin.rejected', () => this.close());
    } else if ((kind === 'prepare' || kind === 'complete') && page.order) {
      this.run(
        this.orders.act(kind === 'prepare' ? 'prepare' : 'completeSale', page.order.id),
        kind === 'prepare' ? 'ful.prepared' : 'ful.saleCompleted',
        () => this.close(),
      );
    }
  }

  protected retry(): void {
    this.reload.update((n) => n + 1);
  }

  private run(request$: Observable<unknown>, successKey: TranslationKey, done?: () => void): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.failure.set(null);
    request$.subscribe({
      next: () => {
        this.busy.set(false);
        done?.();
        this.toast.show({ type: 'success', key: successKey });
        this.reload.update((n) => n + 1);
      },
      error: (err: unknown) => {
        // nothing was saved by the backend: show why, reload the real state
        this.busy.set(false);
        this.failureStatus.set(err instanceof ApiError ? err.status : -1);
        this.failure.set(err instanceof ApiError && !err.isNetworkError ? err.message : '');
        this.toast.show({ type: 'error', key: this.failureKey() }, 6000);
        this.reload.update((n) => n + 1);
      },
    });
  }
}
