import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';

import { ApiError } from '../../core/http/api-error';
import { OrderDetailsDto, PaymentMethod } from '../../core/models/order.model';
import { CartService } from '../../core/services/cart.service';
import { OrderService } from '../../core/services/order.service';
import { PaymentRedirectService } from '../../core/services/payment-redirect-service';
import { ToastService } from '../../core/services/toast.service';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';
import { Breadcrumb, BreadcrumbItem } from '../../shared/ui/breadcrumb/breadcrumb.component';
import { Price } from '../../shared/ui/price/price.component';
import { StateMessage } from '../../shared/ui/state-message/state-message.component';
import { EGYPT_PHONE_PATTERN, ZIP_PATTERN, errorMessage } from '../auth/validation';


@Component({
  selector: 'app-checkout',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, Breadcrumb, Price, StateMessage],
  templateUrl: './checkout.component.html',
  styleUrl: './checkout.component.css',
})
export class Checkout {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly router = inject(Router);
  private readonly orders = inject(OrderService);
  private readonly payment = inject(PaymentRedirectService);
  private readonly toast = inject(ToastService);
  protected readonly cart = inject(CartService);

  protected readonly breadcrumb: BreadcrumbItem[] = [
    { key: 'nav.home', url: '/' },
    { key: 'nav.cart', url: '/cart' },
    { key: 'checkout.title' },
  ];

  protected readonly form = this.fb.group({
    street: ['', [Validators.required, Validators.minLength(5)]],
    city: ['', [Validators.required, Validators.minLength(2)]],
    zipCode: ['', [Validators.pattern(ZIP_PATTERN)]],
    phoneNumber: ['', [Validators.required, Validators.pattern(EGYPT_PHONE_PATTERN)]],
    paymentMethod: ['CashOnDelivery' as PaymentMethod, [Validators.required]],
  });

  protected readonly placing = signal(false);
  protected readonly failure = signal<string | null>(null);
  protected readonly errorMessage = errorMessage;

  protected placeOrder(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const cartId = this.cart.cartId();
    if (!cartId || this.placing()) return;

    this.placing.set(true);
    this.failure.set(null);

    const v = this.form.getRawValue();
    let created: OrderDetailsDto | null = null;

    this.orders
      .createFromCart({
        cartId,
        shippingAddress: { street: v.street.trim(), city: v.city.trim(), zipCode: v.zipCode || null },
        phoneNumber: v.phoneNumber,
      })
      .pipe(
        switchMap((order) => {
          created = order;
          this.cart.forget(); // the backend already deleted the Redis cart
          return this.orders.pay(order.id, v.paymentMethod);
        }),
      )
      .subscribe({
        next: (result) => {
          if (v.paymentMethod === 'Card' && result.paymentUrl) {
            // Leave the site: Paymob shows its own secure card form
            this.payment.goToPaymob(result.order.id, result.paymentUrl);
            return;
          }
          this.router.navigate(['/orders', result.order.id], { queryParams: { placed: 1 } });
        },
        error: (err: unknown) => {
          this.placing.set(false);
          if (created) {
            // Order exists but payment could not start (e.g. stock changed, Paymob down)
            this.toast.show({ type: 'error', key: 'checkout.payFailed' }, 6000);
            this.router.navigate(['/orders', created.id]);
            return;
          }
          // Backend messages are in English: shown as details under our translated title
          this.failure.set(err instanceof ApiError ? err.message : '');
        },
      });
  }
}