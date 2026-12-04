import { DOCUMENT, Injectable, inject } from '@angular/core';

const PENDING_ORDER_KEY = 'famenova.pendingPaymentOrderId';

/**
 * Card payments leave our site (Paymob checkout page) and come back to /payment-result.
 * Before leaving we remember WHICH order is being paid, so the result page can ask
 * the backend for that order's REAL payment status.
 *
 * We never trust the query string Paymob adds to the return URL (success=true etc.):
 * anyone can type that in the address bar. Only the backend (updated by the Paymob
 * webhook) decides whether the order is paid.
 */
@Injectable({ providedIn: 'root' })
export class PaymentRedirectService {
  private readonly document = inject(DOCUMENT);

  goToPaymob(orderId: number, paymentUrl: string): void {
    try {
      sessionStorage.setItem(PENDING_ORDER_KEY, String(orderId));
    } catch {
      /* storage blocked: the result page will show "check your orders" */
    }
    // A full page navigation to another site (not the Angular router)
    this.document.location.assign(paymentUrl);
  }

  /** The order we sent to Paymob in this tab, or null */
  pendingOrderId(): number | null {
    try {
      const id = Number(sessionStorage.getItem(PENDING_ORDER_KEY));
      return Number.isInteger(id) && id > 0 ? id : null;
    } catch {
      return null;
    }
  }

  clear(): void {
    try {
      sessionStorage.removeItem(PENDING_ORDER_KEY);
    } catch {
      /* storage blocked */
    }
  }
}