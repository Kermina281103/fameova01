import { Component, computed, inject, input } from '@angular/core';
import { LanguageService } from '../../../../core/i18n/language.service';
import { TranslationKey } from '../../../../core/i18n/translations';
import { TranslatePipe } from '../../../../shared/pipes/translate.pipe';
import { formatNumber, percentChange } from './format';

/**
 * KPI tile: label · value · signed change vs a NAMED period.
 * Direction is shown with an arrow AND a sign (never color alone).
 */
@Component({
  selector: 'app-stat-tile',
  imports: [TranslatePipe],
  template: `
    <div class="tile" [class.accent]="accent()">
      <span class="label">{{ label() | t }}</span>
      <span class="value">
        {{ formatted() }}
        @if (money()) {
          <small>{{ 'common.currency' | t }}</small>
        }
      </span>
      @if (previous() !== null) {
        @let c = change();
        <span class="delta" [class.up]="c !== null && c > 0" [class.down]="c !== null && c < 0">
          @if (c === null) {
            {{ 'dash.new' | t }}
          } @else {
            <span aria-hidden="true">{{ c > 0 ? '▲' : c < 0 ? '▼' : '•' }}</span>
            {{ (c > 0 ? '+' : '') + formatPct(c) }}%
          }
          <span class="vs">{{ vsKey() | t }}</span>
        </span>
      } @else if (hint()) {
        <span class="vs">{{ hint()! | t }}</span>
      }
    </div>
  `,
  styles: `
    .tile { display: grid; gap: 4px; align-content: start; height: 100%; padding: var(--space-4); background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-lg); }
    .tile.accent { background: linear-gradient(135deg, #fff 0%, var(--color-primary-soft) 100%); border-color: var(--color-blush); }
    .label { color: var(--color-muted); font-size: var(--font-size-xs); font-weight: 700; }
    .value { font-size: var(--font-size-2xl); font-weight: 700; line-height: 1.15; font-variant-numeric: tabular-nums; }
    .value small { font-size: 0.5em; color: var(--color-muted); font-weight: 600; }
    .delta { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px; font-size: var(--font-size-xs); font-weight: 700; color: var(--color-muted); }
    .delta.up { color: var(--color-success); }
    .delta.down { color: var(--color-danger); }
    .vs { color: var(--color-muted); font-weight: 500; font-size: var(--font-size-xs); }
  `,
})
export class StatTile {
  private readonly language = inject(LanguageService);

  readonly label = input.required<TranslationKey>();
  readonly value = input.required<number>();
  /** null = no comparison */
  readonly previous = input<number | null>(null);
  readonly vsKey = input<TranslationKey>('dash.vsPrevious');
  readonly money = input(false);
  readonly hint = input<TranslationKey | null>(null);
  readonly accent = input(false);

  protected readonly formatted = computed(() => formatNumber(this.value(), this.language.lang(), this.money() ? 2 : 0));
  protected readonly change = computed(() => percentChange(this.value(), this.previous() ?? 0));

  protected formatPct(value: number): string {
    return formatNumber(value, this.language.lang(), 1);
  }
}
