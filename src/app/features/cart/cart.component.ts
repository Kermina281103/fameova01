import { Component, computed, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { NEVER, catchError, forkJoin, map, of, switchMap } from 'rxjs';
import { CartItemDto } from '../../core/models/cart.model';
import { CartService } from '../../core/services/cart.service';
import { ProductService } from '../../core/services/product.service';
import { injectIsBrowser } from '../../core/utils/platform';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';
import { Breadcrumb, BreadcrumbItem } from '../../shared/ui/breadcrumb/breadcrumb.component';
import { Price } from '../../shared/ui/price/price.component';
import { StateMessage } from '../../shared/ui/state-message/state-message.component';
import { CartItem, LiveInfo } from './cart-item/cart-item.component';

@Component({
  selector: 'app-cart',
  imports: [RouterLink, TranslatePipe, Breadcrumb, Price, StateMessage, CartItem],
  templateUrl: './cart.component.html',
  styleUrl: './cart.component.css',
})
export class Cart {
  protected readonly cart = inject(CartService);
  private readonly productService = inject(ProductService);
  private readonly isBrowser = injectIsBrowser();

  protected readonly breadcrumb: BreadcrumbItem[] = [{ key: 'nav.home', url: '/' }, { key: 'nav.cart' }];


  private readonly productIds = computed(() => this.cart.items().map((i) => i.id).join(','));

  protected readonly live = toSignal(
    this.isBrowser
      ? toObservable(this.productIds).pipe(
          switchMap((ids) => {
            const list = ids ? ids.split(',').map(Number) : [];
            if (!list.length) return of(new Map<number, LiveInfo | null>());

            return forkJoin(
              list.map((id) =>
                this.productService.getProduct(id).pipe(
                  map((p): [number, LiveInfo | null] => [id, { stock: p.isDeleted ? 0 : p.stock, price: p.price }]),
                  catchError(() => of<[number, LiveInfo | null]>([id, null])),
                ),
              ),
            ).pipe(map((entries) => new Map(entries)));
          }),
        )
      : NEVER,
    { initialValue: new Map<number, LiveInfo | null>() },
  );

  /** true if at least one item is out of stock or above the available stock */
  protected readonly hasStockIssues = computed(() =>
    this.cart.items().some((item) => {
      const info = this.live().get(item.id);
      return !!info && (info.stock <= 0 || item.quantity > info.stock);
    }),
  );

protected readonly canCheckout = computed(
  () => !this.cart.isEmpty() && !!this.cart.cartId() && !this.hasStockIssues() && !this.cart.error(),
);

  protected infoFor(item: CartItemDto): LiveInfo | null {
    return this.live().get(item.id) ?? null;
  }

  

  protected setQuantity(item: CartItemDto, quantity: number): void {
    this.cart.updateQuantity(item.id, quantity);
  }
}