import { Component, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { TranslatePipe } from '../../pipes/translate.pipe';

/** <app-price [value]="product.price" />  ->  120.00 EGP / ج.م */
@Component({
  selector: 'app-price',
  imports: [DecimalPipe, TranslatePipe],
  template: `{{ value() | number: '1.2-2' }}<small>&nbsp;{{ 'common.currency' | t }}</small>`,
  styles: `
    :host { white-space: nowrap; font-weight: 700; }
    small { font-size: 0.72em; font-weight: 600; color: var(--color-muted); }
  `,
})
export class Price {
  readonly value = input.required<number>();
}