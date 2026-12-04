

/** famenova.Domain/Enums/OrderStatus.cs */
export type OrderStatus = 'Pending' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled' | 'Returned';
/** famenova.Domain/Enums/PaymentStatus.cs */
export type PaymentStatus = 'Pending' | 'Paid' | 'Failed' | 'Refunded';
/** famenova.Domain/Enums/PaymentMethod.cs  (CashOnDelivery = 1, Card = 2) */
export type PaymentMethod = 'CashOnDelivery' | 'Card';

/** Famenova.Shared/Dtos/Common/AddressDto.cs  (the C# property is lowercase "street") */
export interface AddressDto {
  street: string;
  city: string;
  zipCode: string | null;
}

export interface OrderItemDto {
  productId: number;
  productName: string;
  unitPrice: number;
  quantity: number;
  subTotal: number;
}

export interface OrderListItemDto {
  id: number;
  orderDate: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod | null;
  source: string;
  total: number;
  customerName: string | null;
}

export interface OrderDetailsDto {
  id: number;
  orderDate: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod | null;
  source: string;
  shippingAddress: AddressDto;
  phoneNumber: string;
  userId: number;
  customerName: string | null;
  subtotal: number;
  deliveryFee: number;
  total: number;
  /** Backend rule: OrderStatus = Pending AND PaymentStatus = Pending or Failed */
  canBePaid: boolean;
  items: OrderItemDto[];
}

/** POST /api/Order/createWithCart body */
export interface CreateOrderFromCartDto {
  cartId: string;
  shippingAddress: AddressDto;
  phoneNumber: string;
}

/** POST /api/Order/pay response */
export interface PayOrderResultDto {
  order: OrderDetailsDto;
  /** Paymob unified checkout URL (only for Card) */
  paymentUrl: string | null;
  merchantRefNumber: string | null;
}

/** Order.Cancel() in the Domain allows only these */
export function canCancel(order: { orderStatus: OrderStatus }): boolean {
  return order.orderStatus === 'Pending' || order.orderStatus === 'Processing';
}
/**
 * What an admin may do next, mirrored from famenova.Domain/Entities/Order.cs
 * (Ship, Deliver, RefuseDelivery, Cancel, MarkAsRefunded) so we only offer actions the API accepts.
 */
export const adminOrderRules = {
  canShip: (o: OrderDetailsDto) => o.orderStatus === 'Processing',
  canDeliver: (o: OrderDetailsDto) => o.orderStatus === 'Shipped',
  canRefuse: (o: OrderDetailsDto) => o.orderStatus === 'Shipped' && o.paymentMethod === 'CashOnDelivery',
  canCancel: (o: OrderDetailsDto) => o.orderStatus === 'Pending' || o.orderStatus === 'Processing',
  canMarkRefunded: (o: OrderDetailsDto) => o.orderStatus === 'Cancelled' && o.paymentStatus === 'Paid',
};
