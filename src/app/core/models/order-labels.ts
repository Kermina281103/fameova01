import { TranslationKey } from '../i18n/translations';
import { OrderStatus, PaymentMethod, PaymentStatus } from './order.model';

/**
 * Enum value -> translation key, in ONE place.
 * Typed Records: if the backend adds a status, TypeScript forces us to add it here.
 */
export const ORDER_STATUS_KEYS: Record<OrderStatus, TranslationKey> = {
  Pending: 'status.order.Pending',
  Processing: 'status.order.Processing',
  Shipped: 'status.order.Shipped',
  Delivered: 'status.order.Delivered',
  Cancelled: 'status.order.Cancelled',
  Returned: 'status.order.Returned',
};

export const PAYMENT_STATUS_KEYS: Record<PaymentStatus, TranslationKey> = {
  Pending: 'status.payment.Pending',
  Paid: 'status.payment.Paid',
  Failed: 'status.payment.Failed',
  Refunded: 'status.payment.Refunded',
};

export const PAYMENT_METHOD_KEYS: Record<PaymentMethod, TranslationKey> = {
  CashOnDelivery: 'status.method.CashOnDelivery',
  Card: 'status.method.Card',
};

/** famenova.Domain/Enums/OrderSource.cs — sent as text ("Cart" | "Prescription") */
export function orderSourceKey(source: string): TranslationKey {
  return source === 'Prescription' ? 'status.source.Prescription' : source === 'Cart' ? 'status.source.Cart' : 'status.unknown';
}

export function paymentMethodKey(method: PaymentMethod | null): TranslationKey {
  return method ? PAYMENT_METHOD_KEYS[method] : 'orders.methodNone';
}