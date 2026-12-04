import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../../../core/i18n/language.service';
import { ProfitDto } from '../../../../core/models/dashboard.model';
import { Loadable } from '../../../../core/utils/loadable';
import { TranslatePipe } from '../../../../shared/pipes/translate.pipe';
import { formatNumber } from './format';

/**
 * D5 — gross profit of the period, from the cost of the goods actually sold (fixed at confirmation).
 * Never estimated: sales without a recorded cost are left out of the profit and reported, with what
 * the admin should fill in so future sales are counted.
 */
@Component({
  selector: 'app-profit-panel',
  imports: [TranslatePipe, RouterLink],
  template: `
    @let d = data();
    @switch (d.status) {
      @case ('loading') {
        <div class="skeleton" style="height: 160px"></div>
      }
      @case ('error') {
        <p class="text-danger small">{{ d.errorKey | t }}</p>
      }
      @case ('ready') {
        @let p = d.data;
        @if (p.revenue === 0) {
          <p class="muted small">{{ 'dash.noSales' | t }}</p>
        } @else if (p.costedRevenue === 0) {
          <div class="alert alert-warning">{{ 'dash.profitNoCost' | t }}</div>
        } @else {
          <dl class="profit">
            <div class="main">
              <dt>{{ 'dash.grossProfit' | t }}</dt>
              <dd [class.text-danger]="p.grossProfit < 0">{{ money(p.grossProfit) }} <small>{{ 'common.currency' | t }}</small></dd>
            </div>
            <div>
              <dt>{{ 'dash.margin' | t }}</dt>
              <dd>{{ p.marginPercent !== null ? num(p.marginPercent, 1) + '%' : '—' }}</dd>
            </div>
            <div>
              <dt>{{ 'dash.costOfGoods' | t }}</dt>
              <dd>{{ money(p.costOfGoods) }}</dd>
            </div>
            <div>
              <dt>{{ 'dash.costedRevenue' | t }}</dt>
              <dd>{{ money(p.costedRevenue) }}</dd>
            </div>
          </dl>
          @if (p.coveragePercent < 100) {
            <div class="alert alert-warning">
              {{ 'dash.profitPartial' | t: { pct: num(p.coveragePercent, 1), amount: money(p.uncostedRevenue) } }}
            </div>
          }
        }
        @if (p.missingCostProducts.length && p.coveragePercent < 100) {
          <details>
            <summary class="small">{{ 'dash.missingCostList' | t }}</summary>
            <ul class="missing">
              @for (m of p.missingCostProducts; track m.productId) {
                <li>
                  <a [routerLink]="m.isMedicine ? ['/admin/medicines', m.productId] : ['/admin/products', m.productId, 'edit']">{{ m.name }}</a>
                  <span class="muted small">{{ money(m.revenue) }}</span>
                </li>
              }
            </ul>
          </details>
        }
        @if (p.batchesWithoutCost > 0 || p.productsWithoutCost > 0) {
          <p class="muted small">{{ 'dash.costToFill' | t: { batches: p.batchesWithoutCost, products: p.productsWithoutCost } }}</p>
        }
        <p class="muted small">{{ 'dash.profitHow' | t }}</p>
      }
    }
  `,
  styles: `
    :host { display: grid; gap: var(--space-3); }
    .profit { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3); margin: 0; }
    .profit .main { grid-column: 1 / -1; }
    .profit dt { color: var(--color-muted); font-size: var(--font-size-xs); font-weight: 700; }
    .profit dd { margin: 0; font-weight: 700; font-variant-numeric: tabular-nums; }
    .profit .main dd { font-size: var(--font-size-2xl); }
    .missing { display: grid; gap: var(--space-1); margin: var(--space-2) 0 0; padding: 0; list-style: none; }
    .missing li { display: flex; justify-content: space-between; gap: var(--space-2); font-size: var(--font-size-sm); }
    .missing a:hover { color: var(--color-primary); }
  `,
})
export class ProfitPanel {
  readonly data = input.required<Loadable<ProfitDto>>();
  private readonly language = inject(LanguageService);
  private readonly lang = computed(() => this.language.lang());

  protected num(value: number, digits = 0): string {
    return formatNumber(value, this.lang(), digits);
  }

  protected money(value: number): string {
    return formatNumber(value, this.lang(), 2);
  }
}
