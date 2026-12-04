import { fulfillmentStage, stepIndex, workflowKey } from './prescription-fulfillment';

describe('fulfillmentStage (persisted statuses -> pharmacy stages)', () => {
  it('distinguishes received, under review and medicines selected', () => {
    expect(fulfillmentStage({ status: 'PendingReview', itemCount: 0 })).toBe('received');
    expect(fulfillmentStage({ status: 'PendingReview', itemCount: 0, reviewStartedAtUtc: '2026-11-25T08:00:00Z' })).toBe('review');
    expect(fulfillmentStage({ status: 'PendingReview', itemCount: 2 })).toBe('selected');
    expect(fulfillmentStage({ status: 'NeedsClarification', itemCount: 0 })).toBe('review');
  });

  it('customer approval is NOT a completed sale', () => {
    expect(fulfillmentStage({ status: 'AwaitingCustomerApproval', itemCount: 2 })).toBe('awaiting');
    expect(fulfillmentStage({ status: 'ApprovedByCustomer', itemCount: 2, orderStatus: 'Pending' })).toBe('confirmed');
    expect(fulfillmentStage({ status: 'ApprovedByCustomer', itemCount: 2, orderStatus: 'Processing' })).toBe('preparing');
    expect(fulfillmentStage({ status: 'ApprovedByCustomer', itemCount: 2, orderStatus: 'Shipped' })).toBe('preparing');
  });

  it('only a Delivered order counts as sale completed', () => {
    expect(fulfillmentStage({ status: 'ApprovedByCustomer', itemCount: 2, orderStatus: 'Delivered' })).toBe('completed');
    expect(fulfillmentStage({ status: 'ApprovedByCustomer', itemCount: 2, orderStatus: null })).toBe('confirmed');
    expect(fulfillmentStage({ status: 'ApprovedByCustomer', itemCount: 2, orderStatus: 'Cancelled' })).toBe('cancelled');
    expect(fulfillmentStage({ status: 'RejectedByCustomer', itemCount: 2 })).toBe('rejected');
  });

  it('maps confirmed and preparing to the same timeline step', () => {
    expect(stepIndex('confirmed')).toBe(stepIndex('preparing'));
    expect(stepIndex('completed')).toBe(5);
    expect(stepIndex('rejected')).toBe(-1);
  });

  it('maps workflow codes of StatusUpdate messages to texts, ignores unknown ones', () => {
    expect(workflowKey('SaleCompleted')).toBe('workflow.SaleCompleted');
    expect(workflowKey('SentForApproval')).toBe('workflow.SentForApproval');
    expect(workflowKey('toString')).toBeNull();
    expect(workflowKey('')).toBeNull();
    expect(workflowKey(null)).toBeNull();
  });
});
