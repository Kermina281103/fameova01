import { Component, computed, input } from '@angular/core';
import { TranslationKey } from '../../../core/i18n/translations';
import { ORDER_STATUS_KEYS, PAYMENT_STATUS_KEYS } from '../../../core/models/order-labels';
import { OrderStatus, PaymentStatus } from '../../../core/models/order.model';
import { PRESCRIPTION_STATUS_KEYS } from '../../../core/models/prescription-labels';
import { PrescriptionStatus } from '../../../core/models/prescription.model';
import { TranslatePipe } from '../../pipes/translate.pipe';

type Tone = 'success' | 'warning' | 'danger' | 'neutral';

const ORDER_TONES: Record<OrderStatus, Tone> = {
  Pending: 'warning',
  Processing: 'neutral',
  Shipped: 'neutral',
  Delivered: 'success',
  Cancelled: 'danger',
  Returned: 'danger',
};

const PRESCRIPTION_TONES: Record<PrescriptionStatus, Tone> = {
  PendingReview: 'warning',
  NeedsClarification: 'warning',
  AwaitingCustomerApproval: 'neutral',
  ApprovedByCustomer: 'success',
  RejectedByPharmacy: 'danger',
  RejectedByCustomer: 'danger',
};

const PAYMENT_TONES: Record<PaymentStatus, Tone> = {
  Pending: 'warning',
  Paid: 'success',
  Failed: 'danger',
  Refunded: 'neutral',
};

/** <app-status-badge kind="order" [value]="order.orderStatus" /> */
@Component({
  selector: 'app-status-badge',
  imports: [TranslatePipe],
  template: `<span class="badge" [class]="'badge tone-' + info().tone">{{ info().key | t }}</span>`,
  styles: `
    .tone-success { background: var(--color-success-soft); color: var(--color-success); }
    .tone-warning { background: var(--color-warning-soft); color: var(--color-warning); }
    .tone-danger { background: var(--color-danger-soft); color: var(--color-danger); }
    .tone-neutral { background: var(--color-primary-soft); color: var(--color-primary); }
  `,
})
export class StatusBadge {
  readonly kind = input.required<'order' | 'payment' | 'prescription'>();
  readonly value = input.required<string>();

  protected readonly info = computed((): { key: TranslationKey; tone: Tone } => {
    const kind = this.kind();
    const keys: Record<string, TranslationKey> =
      kind === 'order' ? ORDER_STATUS_KEYS : kind === 'payment' ? PAYMENT_STATUS_KEYS : PRESCRIPTION_STATUS_KEYS;
    const tones: Record<string, Tone> = kind === 'order' ? ORDER_TONES : kind === 'payment' ? PAYMENT_TONES : PRESCRIPTION_TONES;
    const key = keys[this.value()];
    return key ? { key, tone: tones[this.value()] } : { key: 'status.unknown', tone: 'neutral' };
  });
}