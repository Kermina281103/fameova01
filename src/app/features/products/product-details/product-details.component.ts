import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { NEVER, Observable, catchError, map, of, switchMap } from 'rxjs';

import { ProductResponseDto } from '../../../core/models/product.model';
import { CartService } from '../../../core/services/cart.service';
import { CategoryService } from '../../../core/services/category.service';
import { ProductService } from '../../../core/services/product.service';
import { ToastService } from '../../../core/services/toast.service';
import { LOADING, Loadable, toLoadable } from '../../../core/utils/loadable';
import { injectIsBrowser } from '../../../core/utils/platform';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { Breadcrumb, BreadcrumbItem } from '../../../shared/ui/breadcrumb/breadcrumb.component';
import { Price } from '../../../shared/ui/price/price.component';
import { QuantityStepper } from '../../../shared/ui/quantity-stepper/quantity-stepper.component';
import { StateMessage } from '../../../shared/ui/state-message/state-message.component';
import { ProductCard } from '../../../shared/ui/product-card/product-cart.component';

@Component({
  selector: 'app-product-details',
  imports: [RouterLink, TranslatePipe, Breadcrumb, Price, ProductCard, QuantityStepper, StateMessage],
  templateUrl: './product-details.component.html',
  styleUrl: './product-details.component.css',
})
export class ProductDetails {
  private readonly productService = inject(ProductService);
  private readonly categoryService = inject(CategoryService);
  private readonly toast = inject(ToastService);
  protected readonly cart = inject(CartService);
  private readonly isBrowser = injectIsBrowser();

  /** The ":id" route parameter (bound by withComponentInputBinding) */
  readonly id = input.required<string>();

  private readonly productId = computed(() => {
    const n = Number(this.id());
    return Number.isInteger(n) && n > 0 ? n : null;
  });

  private readonly reloadCounter = signal(0);

  /** Product: loading -> ready / error. Reloads when the id changes (e.g. clicking another size). */
  protected readonly state = toSignal(
    this.isBrowser
      ? toObservable(computed(() => ({ id: this.productId(), reload: this.reloadCounter() }))).pipe(
          switchMap(({ id }): Observable<Loadable<ProductResponseDto>> =>
            id
              ? toLoadable(this.productService.getProduct(id))
              : of({ status: 'error', errorKey: 'product.notFound', httpStatus: 404 }),
          ),
        )
      : NEVER,
    { initialValue: LOADING },
  );

  /** The product when it's ready, otherwise null (easier to use in computed values) */
  protected readonly product = computed(() => {
    const s = this.state();
    return s.status === 'ready' && !s.data.isDeleted ? s.data : null;
  });

  protected readonly isNotFound = computed(() => {
    const s = this.state();
    return (s.status === 'error' && s.httpStatus === 404) || (s.status === 'ready' && s.data.isDeleted);
  });

  /** linkedSignal: a writable signal that goes back to 1 every time the product changes */
  protected readonly quantity = linkedSignal({ source: this.productId, computation: () => 1 });

  protected readonly inCart = computed(() => {
    const p = this.product();
    return p ? this.cart.quantityOf(p.id) : 0;
  });

  /** How many more pieces can still be added (stock minus what's already in the cart) */
  protected readonly maxAddable = computed(() => Math.max(0, (this.product()?.stock ?? 0) - this.inCart()));

  protected readonly breadcrumb = computed<BreadcrumbItem[]>(() => [
    { key: 'nav.home', url: '/' },
    { key: 'nav.products', url: '/products' },
    { text: this.product()?.name ?? '' },
  ]);

  /** Up to 4 other products from the same category (empty list if anything fails) */
  protected readonly related = toSignal(
    this.isBrowser
      ? toObservable(this.product).pipe(switchMap((p) => (p ? this.loadRelated(p) : of([]))))
      : NEVER,
    { initialValue: [] as ProductResponseDto[] },
  );

  protected addToCart(): void {
    const p = this.product();
   if (!p || !this.cart.ensureCustomer()) return;
    const added = this.cart.addItem(p, this.quantity());
    if (added > 0) {
      this.toast.show({ type: 'success', key: 'product.added', link: { key: 'nav.cart', url: '/cart' } });
      this.quantity.set(1);
    } else {
      this.toast.show({ type: 'info', key: 'product.maxInCart' });
    }
  }

  protected retry(): void {
    this.reloadCounter.update((n) => n + 1);
  }

  
  private loadRelated(product: ProductResponseDto): Observable<ProductResponseDto[]> {
    return this.categoryService.getActiveCategories().pipe(
      map((categories) => categories.find((c) => c.name === product.categoryName)?.id ?? null),
      switchMap((categoryId) =>
        categoryId
          ? this.productService
              .getProducts({ pageIndex: 1, pageSize: 5, categoryId })
              .pipe(map((page) => page.items.filter((p) => p.id !== product.id).slice(0, 4)))
          : of([]),
      ),
      catchError(() => of([])),
    );
  }
}