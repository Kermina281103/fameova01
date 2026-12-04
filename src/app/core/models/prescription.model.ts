import { AddressDto } from './order.model';

/** famenova.Domain/Enums/PrescriptionStatus.cs (sent as text by the API) */
export type PrescriptionStatus =
  | 'PendingReview'
  | 'NeedsClarification'
  | 'RejectedByPharmacy'
  | 'AwaitingCustomerApproval'
  | 'RejectedByCustomer'
  | 'ApprovedByCustomer';

export const PRESCRIPTION_STATUSES: readonly PrescriptionStatus[] = [
  'PendingReview',
  'NeedsClarification',
  'AwaitingCustomerApproval',
  'ApprovedByCustomer',
  'RejectedByPharmacy',
  'RejectedByCustomer',
];

/** Famenova.Shared/Dtos/PrescriptionOrder/PrescriptionOrderListItemDto.cs */
export interface PrescriptionListItemDto {
  id: number;
  status: PrescriptionStatus;
  totalPrice: number | null;
  /** Can be "0001-01-01T00:00:00" (see BACKEND_ISSUES.md P7): use validDate() before showing it */
  createdAt: string;
  prescriptionImageUrl: string;
  customerName: string | null;
  phoneNumber: string | null;
  clarificationRespondedAt: string | null;
  reviewStartedAtUtc?: string | null;
}

/** Famenova.Shared/Dtos/PrescriptionOrder/PrescriptionOrderItemDto.cs */
export interface PrescriptionItemDto {
  id: number;
  productId: number;
  productName: string;
  quantity: number;
  price: number;
}

/** Famenova.Shared/Dtos/PrescriptionOrder/PrescriptionOrderDetailsDto.cs */
export interface PrescriptionDetailsDto {
  id: number;
  status: PrescriptionStatus;
  prescriptionImageUrl: string;
  deliveryAddress: AddressDto;
  phoneNumber: string;
  rejectReason: string | null;
  totalPrice: number | null;
  createdAt: string;
  customerId: number;
  customerName: string | null;
  /** The regular order created when the customer approved */
  orderId: number | null;
  clarificationRequest: string | null;
  clarificationResponse: string | null;
  /** The API returns a RELATIVE path today (P5): the services make it absolute */
  clarificationImageUrl: string | null;
  clarificationRespondedAt: string | null;
  items: PrescriptionItemDto[];
  /** Not returned yet (P4) */
  customerNotes?: string | null;
  /** When a pharmacist started the review; null = received, not reviewed yet */
  reviewStartedAtUtc?: string | null;
}

/** Famenova.Shared/Dtos/PrescriptionOrder/PrescriptionOrderResponseDto.cs (answer of every command) */
export interface PrescriptionResponseDto {
  id: number;
  prescriptionImageUrl: string;
  deliveryAddress: AddressDto;
  phoneNumber: string;
  status: PrescriptionStatus;
}

/** What the submit form sends (multipart, CreatePrescriptionOrderDto) */
export interface CreatePrescriptionValue {
  file: File;
  deliveryAddress: AddressDto;
  phoneNumber: string;
  /** Sent as CustomerNotes. Ignored by the backend until P4 is done. */
  notes: string;
}

/** Famenova.Application/Specifications/param/PrescriptionOrderSpecParams.cs */
export type PrescriptionSort = '' | 'createdon' | 'createdondesc' | 'status' | 'statusdesc' | 'totalprice' | 'totalpricedesc';

export interface PrescriptionQuery {
  pageIndex: number;
  pageSize: number;
  status?: PrescriptionStatus | null;
  search?: string;
  sort?: PrescriptionSort;
  /** ASP.NET query binding is case-insensitive (HasClarificationResponse) */
  hasClarificationResponse?: boolean | null;
}

/** Domain rules (PrescriptionOrder.cs), so the UI only offers actions the backend will accept */
export const prescriptionRules = {
  canEditItems: (s: PrescriptionStatus) => s === 'PendingReview',
  canRequestClarification: (s: PrescriptionStatus) => s === 'PendingReview',
  canResume: (s: PrescriptionStatus) => s === 'NeedsClarification',
  canReject: (s: PrescriptionStatus) => s === 'PendingReview' || s === 'NeedsClarification',
  canSendForApproval: (s: PrescriptionStatus, itemCount: number) => s === 'PendingReview' && itemCount > 0,
  customerCanDecide: (s: PrescriptionStatus) => s === 'AwaitingCustomerApproval',
  customerCanReply: (s: PrescriptionStatus) => s === 'NeedsClarification',
  isFinal: (s: PrescriptionStatus) =>
    s === 'RejectedByPharmacy' || s === 'RejectedByCustomer' || s === 'ApprovedByCustomer',
};

/** Accepted upload: images or PDF, up to 5 MB */
export const PRESCRIPTION_FILE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] as const;
export const PRESCRIPTION_MAX_BYTES = 5 * 1024 * 1024;
