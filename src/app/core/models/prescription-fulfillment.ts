import { TranslationKey } from '../i18n/translations';
import { OrderStatus } from './order.model';
import { PrescriptionStatus } from './prescription.model';

/**
 * Where a prescription stands from the pharmacy's point of view, derived ONLY from persisted data:
 * PrescriptionOrder.Status + ReviewStartedAtUtc + its items, and the linked Order's status.
 * No new backend status: the existing values are mapped to clear stages.
 *
 *   received   PendingReview, nobody opened the review yet
 *   review     under review (or waiting for a clarification)
 *   selected   medicines selected (saved on the prescription), not sent yet
 *   awaiting   AwaitingCustomerApproval
 *   confirmed  ApprovedByCustomer, order created, stock not committed yet
 *   preparing  order Processing / Shipped (stock committed)
 *   completed  order Delivered = sale completed (persisted by POST api/Order/completeSale or delivery)
 *   rejected   rejected by the pharmacy or the customer
 *   cancelled  the order was cancelled / returned
 */
export type FulfillmentStage =
  | 'received'
  | 'review'
  | 'selected'
  | 'awaiting'
  | 'confirmed'
  | 'preparing'
  | 'completed'
  | 'rejected'
  | 'cancelled';

export interface FulfillmentInput {
  status: PrescriptionStatus;
  reviewStartedAtUtc?: string | null;
  itemCount: number;
  /** null = no order / not loaded */
  orderStatus?: OrderStatus | null;
}

export function fulfillmentStage(p: FulfillmentInput): FulfillmentStage {
  switch (p.status) {
    case 'RejectedByPharmacy':
    case 'RejectedByCustomer':
      return 'rejected';
    case 'AwaitingCustomerApproval':
      return 'awaiting';
    case 'ApprovedByCustomer':
      switch (p.orderStatus) {
        case 'Delivered':
          return 'completed';
        case 'Processing':
        case 'Shipped':
          return 'preparing';
        case 'Cancelled':
        case 'Returned':
          return 'cancelled';
        default:
          return 'confirmed';
      }
    case 'NeedsClarification':
      return p.itemCount > 0 ? 'selected' : 'review';
    case 'PendingReview':
    default:
      if (p.itemCount > 0) return 'selected';
      return p.reviewStartedAtUtc ? 'review' : 'received';
  }
}

/** The 6 visible steps of the timeline (confirmed shares step 5 with preparing) */
export const FULFILLMENT_STEPS: { stage: FulfillmentStage; key: TranslationKey }[] = [
  { stage: 'received', key: 'ful.step.received' },
  { stage: 'review', key: 'ful.step.review' },
  { stage: 'selected', key: 'ful.step.selected' },
  { stage: 'awaiting', key: 'ful.step.awaiting' },
  { stage: 'preparing', key: 'ful.step.preparing' },
  { stage: 'completed', key: 'ful.step.completed' },
];

/** Index of the current step in FULFILLMENT_STEPS (-1 for rejected / cancelled) */
export function stepIndex(stage: FulfillmentStage): number {
  if (stage === 'confirmed') return 4;
  return FULFILLMENT_STEPS.findIndex((s) => s.stage === stage);
}

export const FULFILLMENT_LABELS: Record<FulfillmentStage, TranslationKey> = {
  received: 'ful.received',
  review: 'ful.review',
  selected: 'ful.selected',
  awaiting: 'ful.awaiting',
  confirmed: 'ful.confirmed',
  preparing: 'ful.preparing',
  completed: 'ful.completed',
  rejected: 'ful.rejected',
  cancelled: 'ful.cancelled',
};

const WORKFLOW_EVENT_KEYS: Record<string, TranslationKey> = {
  SentForApproval: 'workflow.SentForApproval',
  ApprovedByCustomer: 'workflow.ApprovedByCustomer',
  RejectedByCustomer: 'workflow.RejectedByCustomer',
  RejectedByPharmacy: 'workflow.RejectedByPharmacy',
  Preparing: 'workflow.Preparing',
  SaleCompleted: 'workflow.SaleCompleted',
};

/** Text of a StatusUpdate message (its body is a WorkflowEvents code); null for an unknown code */
export function workflowKey(code: string | null | undefined): TranslationKey | null {
  return (code && Object.prototype.hasOwnProperty.call(WORKFLOW_EVENT_KEYS, code) && WORKFLOW_EVENT_KEYS[code]) || null;
}
