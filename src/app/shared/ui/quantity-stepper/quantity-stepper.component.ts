import { Component, input, model } from '@angular/core';
import { TranslatePipe } from '../../pipes/translate.pipe';

/**
 * [ − ] 2 [ + ]
 * Two-way binding with model():   <app-quantity-stepper [(value)]="quantity" [max]="stock" />
 */
@Component({
  selector: 'app-quantity-stepper',
  imports: [TranslatePipe],
  template: `
    <div class="stepper" role="group" [attr.aria-label]="'product.quantity' | t" [class.small]="size() === 'sm'">
      <button
        type="button"
        (click)="change(-1)"
        [disabled]="disabled() || value() <= min()"
        [attr.aria-label]="'product.decrease' | t">−</button>
      <output aria-live="polite">{{ value() }}</output>
      <button
        type="button"
        (click)="change(1)"
        [disabled]="disabled() || value() >= max()"
        [attr.aria-label]="'product.increase' | t">+</button>
    </div>
  `,
  styles: `
    .stepper {
      display: inline-flex;
      align-items: center;
      height: 48px;
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-sm);
    }
    button {
      width: 44px;
      height: 100%;
      background: none;
      border: none;
      font-size: var(--font-size-lg);
      cursor: pointer;
      transition: background var(--transition), color var(--transition);
    }
    button:hover:not(:disabled) { background: var(--color-primary-soft); color: var(--color-primary); }
    button:disabled { opacity: 0.35; cursor: not-allowed; }
    output { min-width: 36px; text-align: center; font-weight: 700; }
    .small { height: 38px; }
    .small button { width: 34px; }
  `,
})
export class QuantityStepper {
  /** model() = an input the component can also change (two-way binding) */
  readonly value = model.required<number>();
  readonly min = input(1);
  readonly max = input(99);
  readonly disabled = input(false);
  readonly size = input<'md' | 'sm'>('md');

  protected change(step: number): void {
    const next = Math.min(this.max(), Math.max(this.min(), this.value() + step));
    this.value.set(next);
  }
}