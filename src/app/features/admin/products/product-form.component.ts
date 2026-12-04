import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { NEVER, Observable, combineLatest, map, of, switchMap } from 'rxjs';

import { ApiError } from '../../../core/http/api-error';
import { CategoryResponseDto } from '../../../core/models/category.model';
import { ProductResponseDto } from '../../../core/models/product.model';
import { ToastService } from '../../../core/services/toast.service';
import { LOADING, Loadable, toLoadable } from '../../../core/utils/loadable';
import { injectIsBrowser } from '../../../core/utils/platform';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { StateMessage } from '../../../shared/ui/state-message/state-message.component';
import { errorMessage } from '../../auth/validation';
import { AdminCategoryService } from '../data/admin-category.service';
import { AdminProductService } from '../data/admin-product.service';
import { ImagePicker } from '../image-picker/image-picker.component';

interface PageData {
  categories: CategoryResponseDto[];
  /** null = new product */
  product: ProductResponseDto | null;
}

const WHOLE = /^\d+$/;

/**
 * /admin/products/new        -> POST /api/product/add-product
 * /admin/products/:id/edit   -> PUT  /api/product/update?productId=
 */
@Component({
  selector: 'app-admin-product-form',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, StateMessage, ImagePicker],
  templateUrl: './product-form.component.html',
  styleUrls: ['../admin-ui.css'],
})
export class ProductForm {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly products = inject(AdminProductService);
  private readonly categoriesApi = inject(AdminCategoryService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly isBrowser = injectIsBrowser();

  /** route param; undefined on /new */
  readonly id = input<string>();
  protected readonly productId = computed(() => Number(this.id()) || null);
  protected readonly isEdit = computed(() => this.productId() !== null);

  private readonly reload = signal(0);

  /** Categories + (when editing) the product, loaded together */
  protected readonly data = toSignal(
    this.isBrowser
      ? toObservable(computed(() => ({ id: this.productId(), r: this.reload() }))).pipe(
          switchMap(({ id }): Observable<Loadable<PageData>> =>
            toLoadable(
              combineLatest([this.categoriesApi.all(), id ? this.products.get(id) : of(null)]).pipe(
                map(([categories, product]) => ({ categories, product })),
              ),
            ),
          ),
        )
      : NEVER,
    { initialValue: LOADING },
  );

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(200)]],
    // > 0 with at most 2 decimals ("0" and "0.00" are refused)
    price: ['', [Validators.required, Validators.pattern(/^(?!0+(\.0+)?$)\d+(\.\d{1,2})?$/)]],
    stock: ['0', [Validators.required, Validators.pattern(WHOLE)]],
    // optional (D5): without it, this product's sales can't count in the profit
    purchaseCost: ['', [Validators.pattern(/^\d+(\.\d{1,2})?$/)]],
    categoryId: ['', [Validators.required]],
    description: ['', [Validators.maxLength(2000)]],
    productGroupId: ['', [Validators.pattern(WHOLE)]],
    variantLabel: ['', [Validators.maxLength(50)]],
  });

  protected readonly image = signal<File | null>(null);
  protected readonly saving = signal(false);
  protected readonly failure = signal<string | null>(null);
  protected readonly errorMessage = errorMessage;

  constructor() {
    // When the product arrives, fill the form ONCE (untracked: typing must not re-trigger it)
    effect(() => {
      const d = this.data();
      if (d.status !== 'ready' || !d.data.product) return;
      const p = d.data.product;
      untracked(() => {
        // The response has the category NAME only: find its id in the list
        const category = d.data.categories.find((c) => c.name === p.categoryName);
        this.form.patchValue({
          name: p.name,
          price: String(p.price),
          categoryId: category ? String(category.id) : '',
          description: p.description ?? '',
          variantLabel: p.variantLabel ?? '',
          purchaseCost: p.purchaseCost != null ? String(p.purchaseCost) : '',
        });
        // Stock is NOT edited here (UpdateAsync ignores it): use the Stock button
        this.form.controls.stock.disable();
        // a medicine's cost is recorded per batch (the backend refuses PurchaseCost for it)
        if (p.isMedicine) this.form.controls.purchaseCost.disable();
      });
    });
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.saving()) return;

    this.saving.set(true);
    this.failure.set(null);

    const v = this.form.getRawValue();
    const value = {
      name: v.name,
      price: Number(v.price),
      stock: Number(v.stock),
      description: v.description,
      categoryId: Number(v.categoryId),
      productGroupId: v.productGroupId === '' ? null : Number(v.productGroupId),
      variantLabel: v.variantLabel,
      image: this.image(),
      purchaseCost: this.form.controls.purchaseCost.disabled || v.purchaseCost.trim() === '' ? null : Number(v.purchaseCost),
    };
    const id = this.productId();
    const request$ = id ? this.products.update(id, value) : this.products.create(value);

    request$.subscribe({
      next: () => {
        this.toast.show({ type: 'success', key: 'admin.saved' });
        this.router.navigate(['/admin/products']);
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.failure.set(err instanceof ApiError ? err.message : '');
      },
    });
  }

  protected retry(): void {
    this.reload.update((n) => n + 1);
  }
}