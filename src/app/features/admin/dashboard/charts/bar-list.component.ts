import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../../../core/i18n/language.service';
import { formatNumber } from './format';

export interface BarItem {
  label: string;
  value: number;
  /** optional link (e.g. the medicine page) */
  url?: unknown[];
}

/**
 * Horizontal bars for comparing a handful of categories (statuses, medicines).
 * Single hue, thin bars (10px), 4px rounded data-end, value at the tip, sorted by the caller.
 * Every value is printed, so no tooltip is needed to read it.
 */
@Component({
  selector: 'app-bar-list',
  imports: [RouterLink],
  template: `
    <ul class="bars">
      @for (item of items(); track item.label + $index) {
        <li>
          @if (item.url) {
            <a class="name" [routerLink]="item.url">{{ item.label }}</a>
          } @else {
            <span class="name">{{ item.label }}</span>
          }
          <span class="track">
            <span class="bar" [style.width.%]="pct(item.value)"></span>
            <span class="value">{{ format(item.value) }}</span>
          </span>
        </li>
      }
    </ul>
  `,
  styles: `
    :host { display: block; --viz-series: #a84e3c; }
    .bars { display: grid; gap: var(--space-3); margin: 0; padding: 0; list-style: none; }
    li { display: grid; grid-template-columns: minmax(90px, 38%) 1fr; align-items: center; gap: var(--space-3); font-size: var(--font-size-sm); }
    .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    a.name:hover { color: var(--color-primary); text-decoration: underline; }
    .track { display: flex; align-items: center; gap: var(--space-2); min-width: 0; }
    .bar { height: 10px; min-width: 2px; background: var(--viz-series); border-start-end-radius: 4px; border-end-end-radius: 4px; transition: width 300ms ease; }
    .value { flex: none; font-weight: 700; font-variant-numeric: tabular-nums; }
  `,
})
export class BarList {
  private readonly language = inject(LanguageService);
  readonly items = input.required<BarItem[]>();
  private readonly max = computed(() => Math.max(1, ...this.items().map((i) => i.value)));

  /** leave room for the value label at the tip */
  protected pct(value: number): number {
    return (Math.max(0, value) / this.max()) * 82;
  }

  protected format(value: number): string {
    return formatNumber(value, this.language.lang());
  }
}
