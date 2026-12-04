/** Famenova.Shared/Dtos/PrescriptionOrder/PrescriptionMessageDtos.cs */
export type MessageSender = 'Customer' | 'Pharmacist';
export type PrescriptionMessageKind = 'Message' | 'ClarificationRequest' | 'ClarificationReply' | 'StatusUpdate';

/** Body of a StatusUpdate message (famenova.Domain/Constants/WorkflowEvents.cs) */
export type WorkflowEvent = 'SentForApproval' | 'ApprovedByCustomer' | 'RejectedByCustomer' | 'RejectedByPharmacy' | 'Preparing' | 'SaleCompleted';

export interface PrescriptionMessageDto {
  id: number;
  prescriptionOrderId: number;
  sender: MessageSender;
  kind: PrescriptionMessageKind;
  body: string | null;
  /** Absolute URL of an image / PDF, or null */
  attachmentUrl: string | null;
  /** UTC ("2026-11-24T10:00:00" or with Z) */
  sentAtUtc: string;
  /** When the OTHER side read it; null = not read yet */
  readAtUtc: string | null;
}

export interface UnreadMessagesItemDto {
  prescriptionOrderId: number;
  count: number;
  lastSentAtUtc: string;
  /** the newest unread message is a clarification question / answer */
  isClarification: boolean;
  /** kind of the newest unread message (older backends: absent) */
  lastKind?: PrescriptionMessageKind;
  /** StatusUpdate: its WorkflowEvent code */
  lastBody?: string | null;
}

/** Messages written by the OTHER side that the caller has not read yet */
export interface UnreadMessagesSummaryDto {
  total: number;
  items: UnreadMessagesItemDto[];
}
