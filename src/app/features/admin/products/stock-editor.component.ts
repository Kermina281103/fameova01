import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ApiError } from '../../../core/http/api-error';
import { ProductResponseDto } from '../../../core/models/product.model';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { AdminProductService } from '../data/admin-product.service';

type Mode = 'receive' | 'adjust';

/**
 * Two backend actions:
 *  receive -> POST /api/product/increase  quantity > 0
 *  adjust  -> POST /api/product/adjust    +/-, the result can't be below 0
 * Both are checked here first: the backend answers these mistakes with a 500.
 */
@Component({
  selector: 'app-stock-editor',
  imports: [FormsModule, TranslatePipe],
  template: `
    <form class="stock" (ngSubmit)="apply()">
      <div class="modes" role="radiogroup">
        <label class="check"><input type="radio" name="mode" value="receive" [(ngModel)]="mode" /> {{ 'admin.stockReceive' | t }}</label>
        <label class="check"><input type="radio" name="mode" value="adjust" [(ngModel)]="mode" /> {{ 'admin.stockAdjust' | t }}</label>
      </div>
      <input
        class="input"
        type="number"
        name="amount"
        dir="ltr"
        step="1"
        [(ngModel)]="amount"
        [attr.aria-label]="(mode() === 'receive' ? 'admin.stockReceive' : 'admin.stockAdjust') | t"
        [attr.aria-invalid]="touched() && !valid()" />
      <button type="submit" class="btn btn-primary btn-sm" [disabled]="busy()">{{ 'admin.stockApply' | t }}</button>
      <button type="button" class="btn btn-outline btn-sm" (click)="closed.emit()">{{ 'admin.cancel' | t }}</button>
      <span class="hint" [class.text-danger]="touched() && !valid()">
        @if (touched() && !valid()) {
          {{ 'admin.stockInvalid' | t }}
        } @else if (mode() === 'receive') {
          {{ 'admin.stockReceiveHint' | t }}
        } @else {
          {{ 'admin.stockAdjustHint' | t: { n: product().stock } }}
        }
      </span>
      @if (failure() !== null) {
        <span class="alert alert-danger" role="alert">
          {{ 'admin.actionFailed' | t }}
          @if (failure()) {
            <small class="details" dir="ltr">{{ failure() }}</small>
          }
        </span>
      }
    </form>
  `,
  styles: `
    .stock { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); padding: var(--space-3); background: var(--color-surface-alt); border-radius: var(--radius-md); }
    .modes { display: flex; gap: var(--space-3); }
    .input { width: 110px; }
    .hint, .alert { flex-basis: 100%; font-size: var(--font-size-xs); }
  `,
})
export class StockEditor {
  private readonly service = inject(AdminProductService);

  readonly product = input.required<ProductResponseDto>();
  readonly updated = output<ProductResponseDto>();
  readonly closed = output<void>();

  protected readonly mode = signal<Mode>('receive');
  protected readonly amount = signal<number | null>(null);
  protected readonly touched = signal(false);
  protected readonly busy = signal(false);
  protected readonly failure = signal<string | null>(null);

  protected readonly valid = computed(() => {
    const n = this.amount();
    if (n === null || !Number.isInteger(n)) return false;
    return this.mode() === 'receive' ? n > 0 : n !== 0 && this.product().stock + n >= 0;
  });

  protected apply(): void {
    this.touched.set(true);
    if (!this.valid() || this.busy()) return;

    this.busy.set(true);
    this.failure.set(null);
    const id = this.product().id;
    const n = this.amount()!;
    const request$ = this.mode() === 'receive' ? this.service.increaseStock(id, n) : this.service.adjustStock(id, n);

    request$.subscribe({
      next: (product) => {
        this.busy.set(false);
        this.updated.emit(product);
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.failure.set(err instanceof ApiError ? err.message : '');
      },
    });
  }
}