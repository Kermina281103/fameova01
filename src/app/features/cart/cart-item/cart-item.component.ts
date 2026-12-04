import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CartItemDto } from '../../../core/models/cart.model';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { Price } from '../../../shared/ui/price/price.component';
import { QuantityStepper } from '../../../shared/ui/quantity-stepper/quantity-stepper.component';

/** Live data from GET /api/product/get?id= (null = could not be checked) */
export interface LiveInfo {
  stock: number;
  price: number;
}

/**
 * One line of the cart.
 * Attribute selector: used as <li app-cart-item ...>, so the <ul><li> HTML stays valid
 * and the <li> itself is the component's host element.
 * It only DISPLAYS and EMITS events: the parent (Cart) talks to CartService.
 */
@Component({
  selector: 'li[app-cart-item]',
  imports: [RouterLink, TranslatePipe, Price, QuantityStepper],
  templateUrl: './cart-item.component.html',
  styleUrls: ['./cart-item.component.css', './cart-item-notes.css'],
  host: { '[class.problem]': 'problem()' },
})
export class CartItem {
  readonly item = input.required<CartItemDto>();
  readonly info = input<LiveInfo | null>(null);

  readonly quantityChange = output<number>();
  readonly remove = output<void>();

  /** Out of stock, or more in the cart than available */
  protected readonly problem = computed(() => {
    const info = this.info();
    return !!info && (info.stock <= 0 || this.item().quantity > info.stock);
  });

  /** Stepper limit: the live stock, or 99 if we couldn't check it */
  protected readonly max = computed(() => {
    const info = this.info();
    return info ? Math.max(info.stock, 1) : 99;
  });
}