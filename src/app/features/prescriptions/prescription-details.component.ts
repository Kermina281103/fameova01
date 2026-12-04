import { Component, computed, inject, input, signal, viewChild } from '@angular/core';
import { TranslationKey } from '../../core/i18n/translations';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { NEVER, Observable, catchError, of, switchMap } from 'rxjs';

import { ApiError } from '../../core/http/api-error';
import { LanguageService } from '../../core/i18n/language.service';
import { PRESCRIPTION_CUSTOMER_HINTS } from '../../core/models/prescription-labels';
import { prescriptionRules } from '../../core/models/prescription.model';
import { CustomerPrescriptionView, PrescriptionService } from '../../core/services/prescription.service';
import { OrderService } from '../../core/services/order.service';
import { OrderDetailsDto } from '../../core/models/order.model';
import { RxAlertsService } from '../../core/services/rx-alerts.service';
import { ToastService } from '../../core/services/toast.service';
import { validDate } from '../../core/utils/calendar';
import { LOADING, Loadable, toLoadable } from '../../core/utils/loadable';
import { injectIsBrowser } from '../../core/utils/platform';
import { LocalDatePipe } from '../../shared/pipes/local-date.pipe';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';
import { Breadcrumb, BreadcrumbItem } from '../../shared/ui/breadcrumb/breadcrumb.component';
import { Price } from '../../shared/ui/price/price.component';
import { RxConversation } from '../../shared/ui/rx-conversation/rx-conversation.component';
import { RxDocument } from '../../shared/ui/rx-document/rx-document.component';
import { RxStages } from '../../shared/ui/rx-stages/rx-stages.component';
import { FulfillmentStage, fulfillmentStage } from '../../core/models/prescription-fulfillment';
import { PrescriptionItemDto } from '../../core/models/prescription.model';
import { StateMessage } from '../../shared/ui/state-message/state-message.component';
import { StatusBadge } from '../../shared/ui/status-badge/status-badge.component';
import { RxFilePicker } from './rx-file-picker.component';

/**
 * /prescriptions/:id
 * - shows the uploaded prescription, its status and (when the backend sends them) the proposed items
 * - AwaitingCustomerApproval: approve (-> a regular order is created, then paid on /orders/:id) or reject
 * - NeedsClarification: answer the pharmacist (P3)
 */
@Component({
  selector: 'app-prescription-details',
  imports: [RouterLink, TranslatePipe, LocalDatePipe, Breadcrumb, Price, RxDocument, RxStages, StateMessage, StatusBadge, RxFilePicker, RxConversation],
  templateUrl: './prescription-details.component.html',
  styleUrls: ['./prescriptions.css', './prescription-parts.css', './prescription-action.css', './rx-decide.css'],
})
export class PrescriptionDetails {
  private readonly service = inject(PrescriptionService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  protected readonly alerts = inject(RxAlertsService);
  private readonly orders = inject(OrderService);
  private readonly language = inject(LanguageService);
  private readonly isBrowser = injectIsBrowser();

  readonly id = input.required<string>();
  protected readonly rxId = computed(() => Number(this.id()) || 0);

  protected readonly rules = prescriptionRules;
  protected readonly hints = PRESCRIPTION_CUSTOMER_HINTS;
  protected readonly validDate = validDate;

  protected readonly breadcrumb = computed<BreadcrumbItem[]>(() => [
    { key: 'nav.home', url: '/' },
    { key: 'rx.myTitle', url: '/prescriptions' },
    { text: `#${this.rxId()}` },
  ]);

  private readonly reload = signal(0);

  protected readonly data = toSignal(
    this.isBrowser
      ? toObservable(computed(() => ({ id: this.rxId(), r: this.reload() }))).pipe(
          switchMap(({ id }): Observable<Loadable<CustomerPrescriptionView>> => toLoadable(this.service.mineById(id))),
        )
      : NEVER,
    { initialValue: LOADING },
  );

  /**
   * The order created when the customer approved: its REAL payment status decides whether we
   * offer "open the order and pay" (only while OrderDetailsDto.canBePaid) or just "view the order".
   * null while loading, when there is no order, or if it can't be read (the link still works).
   */
  protected readonly linkedOrder = toSignal(
    toObservable(
      computed(() => {
        const d = this.data();
        return d.status === 'ready' ? (d.data.details?.orderId ?? null) : null;
      }),
    ).pipe(
      switchMap((orderId): Observable<OrderDetailsDto | null> =>
        orderId && this.isBrowser ? this.orders.getMyOrder(orderId).pipe(catchError(() => of(null))) : of(null),
      ),
    ),
    { initialValue: null },
  );

  /** Timeline stage from persisted data (prescription status + review marker + items + linked order) */
  protected readonly stage = computed<FulfillmentStage>(() => {
    const d = this.data();
    if (d.status !== 'ready') return 'received';
    const det = d.data.details;
    return fulfillmentStage({
      status: d.data.summary.status,
      reviewStartedAtUtc: det?.reviewStartedAtUtc ?? d.data.summary.reviewStartedAtUtc,
      itemCount: det?.items.length ?? 0,
      orderStatus: this.linkedOrder()?.orderStatus ?? null,
    });
  });

  protected readonly stoppedAt = computed<FulfillmentStage>(() => {
    const d = this.data();
    if (d.status !== 'ready') return 'received';
    if (d.data.summary.status === 'RejectedByCustomer') return 'awaiting';
    if (this.linkedOrder()) return 'preparing';
    return d.data.details?.items.length ? 'selected' : 'review';
  });

  protected itemsTotal(items: PrescriptionItemDto[]): number {
    return items.reduce((n, i) => n + i.price * i.quantity, 0);
  }

  // ---------- decisions ----------
  protected readonly confirming = signal<'approve' | 'reject' | null>(null);
  protected readonly busy = signal(false);
  /** null = no error; '' = no server text to show */
  protected readonly failure = signal<string | null>(null);
  private readonly failureStatus = signal(0);

  /**
   * 403 / 415 on a customer action = the backend contract isn't there yet (e.g. provideClarification
   * is still Admin-only, BACKEND_ISSUES.md P3), not something the customer did wrong.
   */
  protected readonly failureKey = computed<TranslationKey>(() => {
    const status = this.failureStatus();
    if (status === 0 && !this.failure()) return 'common.serverDown';
    if (status === 403 || status === 415) return 'rx.backendNotReady';
    return 'orders.actionFailed';
  });

  // ---------- clarification reply ----------
  protected readonly replyText = signal('');
  protected readonly replyFile = signal<File | null>(null);
  protected readonly replyTried = signal(false);
  /** The customer already answered and opened the form again to change the answer */
  protected readonly editingReply = signal(false);

  /** One tap answers for the most common questions; the text stays editable before sending */
  protected readonly quickReplies: readonly TranslationKey[] = ['rxAlert.quickYes', 'rxAlert.quickNo', 'rxAlert.quickCall'];

  /** The conversation (null while loading / on an older backend) */
  private readonly chat = viewChild<RxConversation>('chat');
  /** The backend has no conversation API (404/405): fall back to the reply form of provideClarification */
  protected readonly chatUnavailable = signal(false);

  protected useQuick(key: TranslationKey): void {
    const text = this.language.translate(key);
    const chat = this.chat();
    if (chat && !this.chatUnavailable()) chat.prefill(text);
    else this.replyText.set(text);
  }

  protected focusChat(): void {
    this.chat()?.focus();
  }

  /** A message was stored: the status may have changed (a reply while NeedsClarification) */
  protected onChatSent(): void {
    this.editingReply.set(false);
    this.alerts.markAnswered(this.rxId());
    this.reload.update((n) => n + 1);
  }

  protected startEdit(previous: string | null): void {
    const chat = this.chat();
    if (chat && !this.chatUnavailable()) {
      chat.prefill(previous ?? '');
      return;
    }
    this.replyText.set(previous ?? '');
    this.replyFile.set(null);
    this.replyTried.set(false);
    this.failure.set(null);
    this.editingReply.set(true);
  }

  /** mobile bar: open the confirmation in the side panel and bring it into view */
  protected decide(kind: 'approve' | 'reject'): void {
    this.confirming.set(kind);
    if (this.isBrowser) setTimeout(() => document.getElementById('decision')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  protected approve(): void {
    if (this.busy()) return;
    this.start();
    this.service.approve(this.rxId()).subscribe({
      next: (order) => {
        this.toast.show({ type: 'success', key: 'rx.approved' }, 6000);
        // The order exists now: the existing order page handles payment (cash or card)
        this.router.navigate(['/orders', order.id]);
      },
      error: (err: unknown) => this.fail(err),
    });
  }

  protected reject(): void {
    if (this.busy()) return;
    this.start();
    this.service.reject(this.rxId()).subscribe({
      next: () => this.done('rx.rejectedByYou'),
      error: (err: unknown) => this.fail(err),
    });
  }

  protected sendReply(): void {
    this.replyTried.set(true);
    if (!this.replyText().trim() && !this.replyFile()) return;
    if (this.busy()) return;
    this.start();
    this.service.reply(this.rxId(), this.replyText(), this.replyFile()).subscribe({
      next: () => {
        this.replyText.set('');
        this.replyFile.set(null);
        this.replyTried.set(false);
        this.editingReply.set(false);
        this.alerts.markAnswered(this.rxId());
        this.done('rx.replySent');
      },
      error: (err: unknown) => this.fail(err),
    });
  }

  protected retry(): void {
    this.reload.update((n) => n + 1);
  }

  private start(): void {
    this.busy.set(true);
    this.failure.set(null);
    this.failureStatus.set(0);
  }

  private done(key: 'rx.rejectedByYou' | 'rx.replySent'): void {
    this.busy.set(false);
    this.confirming.set(null);
    this.toast.show({ type: 'success', key });
    this.reload.update((n) => n + 1);
  }

  private fail(err: unknown): void {
    this.busy.set(false);
    this.confirming.set(null);
    this.failureStatus.set(err instanceof ApiError ? err.status : -1);
    this.failure.set(err instanceof ApiError && !err.isNetworkError ? err.message : '');
    this.toast.show({ type: 'error', key: this.failureKey() }, 6000);
  }
}
