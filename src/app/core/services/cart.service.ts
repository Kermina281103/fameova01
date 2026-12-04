import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth/auth.service';
import { ApiResponse } from '../http/api-model';
import { unwrapApi } from '../http/unwrap-api';
import { CartDto, CartItemDto } from '../models/cart.model';
import { ProductResponseDto } from '../models/product.model';
import { injectIsBrowser } from '../utils/platform';
import { ToastService } from './toast.service';


@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly baseUrl = `${environment.apiUrl}/Cart`;
  private readonly isBrowser = injectIsBrowser();

  // ---------- private, writable state ----------
  private readonly cart = signal<CartDto>({ id: null, cartItems: [] });

  // ---------- public, read-only state ----------
  readonly loading = signal(false);
  readonly error = signal<'load' | 'save' | null>(null);

  readonly items = computed(() => this.cart().cartItems);
  readonly count = computed(() => this.items().reduce((sum, item) => sum + item.quantity, 0));
  readonly subtotal = computed(() => this.items().reduce((sum, item) => sum + item.price * item.quantity, 0));
  readonly isEmpty = computed(() => this.items().length === 0);
  readonly cartId = computed(() => this.cart().id);

  constructor() {
    if (!this.isBrowser) return;

    // "12" for customer #12, "" otherwise. A string, so a token refresh
    // (same user, new object) does NOT count as a change.
    const customerId = computed(() => (this.auth.isCustomer() ? String(this.auth.user()?.id) : ''));

    // When the customer signs in / out / changes, load (or hide) the right cart
    effect(() => {
      const id = customerId();
      untracked(() => {
        this.cart.set({ id: null, cartItems: [] });
        this.error.set(null);
        if (id) this.load();
      });
    });
  }

  /**
   * Call before any cart action from the UI.
   * Guest -> goes to /login and comes back here after signing in.
   * Admin/Pharmacist -> explains that only customer accounts have a cart.
   */
  ensureCustomer(): boolean {
    if (this.auth.isCustomer()) return true;

    if (!this.auth.isLoggedIn()) {
      this.toast.show({ type: 'info', key: 'cart.signInFirst' });
      this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
    } else {
      this.toast.show({ type: 'info', key: 'cart.customersOnly' });
    }
    return false;
  }

  /** Loads the saved cart of the signed-in customer. Also used by "Try again". */
  load(): void {
    const id = readCartId(this.auth.user()?.id);
    if (!id) return;

    this.loading.set(true);
    this.error.set(null);

    const params = new HttpParams().set('cartId', id);
    this.http
      .get<ApiResponse<CartDto>>(this.baseUrl, { params })
      .pipe(unwrapApi())
      .subscribe({
        next: (cart) => {
          this.cart.set({ id: cart.id, cartItems: cart.cartItems ?? [] });
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          if (err?.status === 404) {
            this.forget(); // expired in Redis (TTL) or already turned into an order
          } else {
            this.error.set('load');
          }
        },
      });
  }

  quantityOf(productId: number): number {
    return this.items().find((i) => i.id === productId)?.quantity ?? 0;
  }

  /** Adds `quantity` pieces, never more than the known stock. Returns how many were really added. */
  addItem(product: ProductResponseDto, quantity = 1): number {
    const current = this.quantityOf(product.id);
    const newQuantity = Math.min(current + quantity, product.stock);
    const added = newQuantity - current;
    if (added <= 0) return 0;

    const existing = this.items().find((i) => i.id === product.id);
    const item: CartItemDto = existing
      ? { ...existing, quantity: newQuantity, price: product.price }
      : {
          id: product.id,
          productName: product.name,
          pictureUrl: product.imageUrl,
          price: product.price,
          quantity: newQuantity,
          categoryName: product.categoryName,
        };

    const items = existing
      ? this.items().map((i) => (i.id === product.id ? item : i)) // keep its position
      : [...this.items(), item];

    this.save(items);
    return added;
  }

  updateQuantity(productId: number, quantity: number): void {
    if (quantity < 1) {
      this.removeItem(productId);
      return;
    }
    this.save(this.items().map((i) => (i.id === productId ? { ...i, quantity } : i)));
  }

  removeItem(productId: number): void {
    const items = this.items().filter((i) => i.id !== productId);
    if (items.length === 0) {
      this.clear();
    } else {
      this.save(items);
    }
  }

  clear(): void {
    const id = this.cart().id;
    this.forget();
    if (!id) return;

    const params = new HttpParams().set('cartId', id);
    this.http.delete(this.baseUrl, { params }).subscribe({ error: () => undefined });
  }

  /**
   * Empties the cart locally WITHOUT calling the API.
   * Used after createWithCart: the backend already deleted the cart from Redis.
   */
  forget(): void {
    this.cart.set({ id: null, cartItems: [] });
    removeCartId(this.auth.user()?.id);
  }

  // ---------- helpers ----------

  /** Optimistic update: show the change now, roll back if the backend refuses it */
  private save(items: CartItemDto[]): void {
    const previous = this.cart();
    this.cart.set({ ...previous, cartItems: items });
    this.error.set(null);

    const body: CartDto = { id: previous.id, cartItems: items };
    const userId = this.auth.user()?.id;

    this.http
      .post<ApiResponse<CartDto>>(this.baseUrl, body)
      .pipe(unwrapApi())
      .subscribe({
        next: (saved) => {
          if (saved.id) {
            saveCartId(userId, saved.id);
            this.cart.update((c) => ({ ...c, id: saved.id }));
          }
        },
        error: () => {
          this.cart.set(previous);
          this.error.set('save');
        },
      });
  }
}

// ---------- cart id per user in localStorage ----------

function key(userId: number | undefined): string | null {
  return userId ? `famenova.cartId.${userId}` : null;
}

function readCartId(userId: number | undefined): string | null {
  const k = key(userId);
  if (!k) return null;
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}

function saveCartId(userId: number | undefined, id: string): void {
  const k = key(userId);
  if (!k) return;
  try {
    localStorage.setItem(k, id);
  } catch {
    /* storage blocked */
  }
}

function removeCartId(userId: number | undefined): void {
  const k = key(userId);
  if (!k) return;
  try {
    localStorage.removeItem(k);
  } catch {
    /* storage blocked */
  }
}