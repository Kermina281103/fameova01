import { Component, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { NEVER, Observable, catchError, map, of, startWith, switchMap, takeWhile, tap, timer } from 'rxjs';

import { OrderDetailsDto } from '../../core/models/order.model';
import { OrderService } from '../../core/services/order.service';
import { PaymentRedirectService } from '../../core/services/payment-redirect-service';
import { injectIsBrowser } from '../../core/utils/platform';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';
import { Price } from '../../shared/ui/price/price.component';

type ResultState =
  | { kind: 'checking' }
  | { kind: 'paid' | 'failed' | 'pending'; order: OrderDetailsDto }
  | { kind: 'no-order' }
  | { kind: 'error' };

/** Ask the backend every 3 s, at most 10 times (30 s), while the payment is still Pending */
const POLL_EVERY_MS = 3000;
const MAX_POLLS = 10;


@Component({
  selector: 'app-payment-result',
  imports: [RouterLink, TranslatePipe, Price],
  templateUrl: './payment-result.component.html',
  styleUrl: './payment-result.component.css',
})
export class PaymentResult {
  private readonly orders = inject(OrderService);
  private readonly payment = inject(PaymentRedirectService);
  private readonly isBrowser = injectIsBrowser();

  /** "Check again" increases it -> polling starts over */
  private readonly reload = signal(0);

  protected readonly state = toSignal(
    this.isBrowser ? toObservable(this.reload).pipe(switchMap(() => this.poll())) : NEVER,
    { initialValue: { kind: 'checking' } as ResultState },
  );

  protected checkAgain(): void {
    this.reload.update((n) => n + 1);
  }

  private poll(): Observable<ResultState> {
    const orderId = this.payment.pendingOrderId();
    if (!orderId) return of({ kind: 'no-order' });

    return timer(0, POLL_EVERY_MS).pipe(
      switchMap(() => this.orders.getMyOrder(orderId)),
      map((order, index): ResultState => {
        if (order.paymentStatus === 'Paid') return { kind: 'paid', order };
        if (order.paymentStatus === 'Failed') return { kind: 'failed', order };
        return index + 1 >= MAX_POLLS ? { kind: 'pending', order } : { kind: 'checking' };
      }),
      // keep polling while 'checking'; let the final state through, then stop
      takeWhile((s) => s.kind === 'checking', true),
      tap((s) => {
        if (s.kind === 'paid') this.payment.clear(); // finished: forget the pending order
      }),
      startWith<ResultState>({ kind: 'checking' }),
      catchError(() => of<ResultState>({ kind: 'error' })),
    );
  }
}