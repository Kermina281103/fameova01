import { TranslationKey } from '../i18n/translations';
import { PrescriptionStatus } from './prescription.model';

/** Typed Record: if the backend adds a status, TypeScript forces us to add it here */
export const PRESCRIPTION_STATUS_KEYS: Record<PrescriptionStatus, TranslationKey> = {
  PendingReview: 'status.rx.PendingReview',
  NeedsClarification: 'status.rx.NeedsClarification',
  RejectedByPharmacy: 'status.rx.RejectedByPharmacy',
  AwaitingCustomerApproval: 'status.rx.AwaitingCustomerApproval',
  RejectedByCustomer: 'status.rx.RejectedByCustomer',
  ApprovedByCustomer: 'status.rx.ApprovedByCustomer',
};

/** One line under the status telling the CUSTOMER what happens next */
export const PRESCRIPTION_CUSTOMER_HINTS: Record<PrescriptionStatus, TranslationKey> = {
  PendingReview: 'rx.hint.PendingReview',
  NeedsClarification: 'rx.hint.NeedsClarification',
  RejectedByPharmacy: 'rx.hint.RejectedByPharmacy',
  AwaitingCustomerApproval: 'rx.hint.AwaitingCustomerApproval',
  RejectedByCustomer: 'rx.hint.RejectedByCustomer',
  ApprovedByCustomer: 'rx.hint.ApprovedByCustomer',
};
