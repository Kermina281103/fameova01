import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProductResponseDto } from '../../../core/models/product.model';
import { CartService } from '../../../core/services/cart.service';
import { ToastService } from '../../../core/services/toast.service';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { Price } from '../price/price.component';

@Component({
  selector: 'app-product-card',
  imports: [RouterLink, TranslatePipe, Price],
  templateUrl: './product-card.component.html',
  styleUrl: './product-card.component.css',
})
export class ProductCard {
  private readonly cart = inject(CartService);
  private readonly toast = inject(ToastService);

  readonly product = input.required<ProductResponseDto>();

  /** true when there is nothing left to add (out of stock, or all stock already in the cart) */
  protected readonly cannotAdd = computed(
    () => this.product().stock <= 0 || this.cart.quantityOf(this.product().id) >= this.product().stock,
  );

  protected addToCart(): void {
    if (!this.cart.ensureCustomer()) return;
    const added = this.cart.addItem(this.product(), 1);
    if (added > 0) {
      this.toast.show({ type: 'success', key: 'product.added', link: { key: 'nav.cart', url: '/cart' } });
    } else {
      this.toast.show({ type: 'info', key: 'product.maxInCart' });
    }
  }
}