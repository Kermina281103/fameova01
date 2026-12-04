import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { NEVER, Observable, map, of, switchMap } from 'rxjs';

import { LanguageService } from '../../../core/i18n/language.service';
import { TranslationKey } from '../../../core/i18n/translations';
import { InventoryAnalyticsDto, KpiView, ProfitDto, SalesView, TopProductsDto, TrendGranularity } from '../../../core/models/dashboard.model';
import { ORDER_STATUS_KEYS } from '../../../core/models/order-labels';
import { OrderListItemDto } from '../../../core/models/order.model';
import { addDays, fromDateInput, startOfDay, toDateInput } from '../../../core/utils/calendar';
import { LOADING, Loadable, toLoadable } from '../../../core/utils/loadable';
import { AllPages } from '../../../core/utils/paging';
import { injectIsBrowser } from '../../../core/utils/platform';
import { LocalDatePipe } from '../../../shared/pipes/local-date.pipe';
import { TranslatePipe } from '../../../shared/pipes/translate.pipe';
import { Price } from '../../../shared/ui/price/price.component';
import { StatusBadge } from '../../../shared/ui/status-badge/status-badge.component';
import {
  AdminAnalyticsService,
  ORDER_STATUSES,
  autoGranularity,
  computeKpis,
  computeSales,
} from '../data/admin-analytics.service';
import { AdminOrderService } from '../data/admin-order.service';
import { expiryInfo } from '../medicines/inventory';
import { BarItem, BarList } from './charts/bar-list.component';
import { TodayTasks } from './today-tasks.component';
import { ProfitPanel } from './charts/profit-panel.component';
import { StatTile } from './charts/stat-tile.component';
import { TrendChart, TrendDatum } from './charts/trend-chart.component';
import { UnavailableCard } from './charts/unavailable-card.component';

export type RangePreset = '7d' | '30d' | '90d' | '12m' | 'month' | 'custom';
const PRESETS: RangePreset[] = ['7d', '30d', '90d', '12m', 'month', 'custom'];
const GROUPS: (TrendGranularity | 'auto')[] = ['auto', 'day', 'week', 'month'];
const LATEST = 5;

const PRESET_KEYS: Record<RangePreset, TranslationKey> = {
  '7d': 'dash.preset.7d',
  '30d': 'dash.preset.30d',
  '90d': 'dash.preset.90d',
  '12m': 'dash.preset.12m',
  month: 'dash.preset.month',
  custom: 'dash.preset.custom',
};
const GROUP_KEYS: Record<TrendGranularity | 'auto', TranslationKey> = {
  auto: 'dash.group.auto',
  day: 'dash.group.day',
  week: 'dash.group.week',
  month: 'dash.group.month',
};

function mapLoadable<A, B>(source: Loadable<A>, fn: (a: A) => B): Loadable<B> {
  return source.status === 'ready' ? { status: 'ready', data: fn(source.data) } : source;
}

/**
 * /admin?range=30d|7d|90d|12m|month|custom&from=yyyy-MM-dd&to=yyyy-MM-dd&group=auto|day|week|month
 *
 * Every number is real backend data:
 *  - sales, orders, AOV, status mix, KPIs: from GET /api/Order/getAll (computed here) until the
 *    /api/Dashboard endpoints exist (then from them, see AdminAnalyticsService)
 *  - inventory: from GET /api/Medicine and /api/MedicineBatch
 *  - best sellers / top categories / profit: shown as "unavailable" until the backend provides them
 */
@Component({
  selector: 'app-admin-dashboard',
  imports: [RouterLink, TranslatePipe, LocalDatePipe, Price, StatusBadge, BarList, StatTile, TrendChart, UnavailableCard, ProfitPanel, TodayTasks],
  templateUrl: './dashboard.component.html',
  styleUrls: ['../admin-ui.css', './dashboard.component.css', './dashboard-sections.css'],
})
export class Dashboard {
  private readonly analytics = inject(AdminAnalyticsService);
  private readonly orders = inject(AdminOrderService);
  private readonly language = inject(LanguageService);
  private readonly router = inject(Router);
  private readonly isBrowser = injectIsBrowser();

  protected readonly serverMode = this.analytics.serverMode;
  protected readonly presets = PRESETS;
  protected readonly groups = GROUPS;
  protected readonly presetKeys = PRESET_KEYS;
  protected readonly groupKeys = GROUP_KEYS;
  protected readonly expiryInfo = expiryInfo;

  // ---------- filters (the URL is the source of truth) ----------
  readonly range = input<string>();
  readonly from = input<string>();
  readonly to = input<string>();
  readonly group = input<string>();

  protected readonly preset = computed<RangePreset>(() => {
    const r = this.range() as RangePreset;
    return PRESETS.includes(r) ? r : '30d';
  });
  protected readonly groupValue = computed<TrendGranularity | 'auto'>(() => {
    const g = this.group() as TrendGranularity | 'auto';
    return GROUPS.includes(g) ? g : 'auto';
  });

  /** Local calendar days, both included */
  protected readonly period = computed(() => {
    const today = startOfDay(new Date());
    switch (this.preset()) {
      case '7d':
        return { from: addDays(today, -6), to: today };
      case '90d':
        return { from: addDays(today, -89), to: today };
      case '12m':
        return { from: new Date(today.getFullYear() - 1, today.getMonth(), today.getDate() + 1), to: today };
      case 'month':
        return { from: new Date(today.getFullYear(), today.getMonth(), 1), to: today };
      case 'custom': {
        const f = fromDateInput(this.from() ?? '');
        const t = fromDateInput(this.to() ?? '');
        if (f && t && f <= t) return { from: f, to: t };
        return { from: addDays(today, -29), to: today };
      }
      default:
        return { from: addDays(today, -29), to: today };
    }
  });
  protected readonly granularity = computed<TrendGranularity>(() => {
    const g = this.groupValue();
    return g === 'auto' ? autoGranularity(this.period().from, this.period().to) : g;
  });
  protected readonly fromInput = computed(() => toDateInput(this.period().from));
  protected readonly toInput = computed(() => toDateInput(this.period().to));
  protected readonly todayInput = toDateInput(new Date());

  protected readonly reload = signal(0);
  private readonly reload$ = toObservable(this.reload);

  // ---------- browser mode: every order, read once per refresh ----------
  protected readonly orderData = toSignal(
    this.isBrowser && !this.serverMode ? this.reload$.pipe(switchMap(() => toLoadable(this.analytics.loadAllOrders()))) : NEVER,
    { initialValue: LOADING as Loadable<AllPages<OrderListItemDto>> },
  );

  // ---------- server mode (D1, D2) ----------
  private readonly serverKpis = toSignal(
    this.isBrowser && this.serverMode ? this.reload$.pipe(switchMap(() => toLoadable(this.analytics.kpis()))) : NEVER,
    { initialValue: LOADING as Loadable<KpiView> },
  );
  private readonly serverSales = toSignal(
    this.isBrowser && this.serverMode
      ? toObservable(computed(() => ({ p: this.period(), g: this.granularity(), r: this.reload() }))).pipe(
          switchMap(({ p, g }) => toLoadable(this.analytics.sales(p.from, p.to, g))),
        )
      : NEVER,
    { initialValue: LOADING as Loadable<SalesView> },
  );

  protected readonly kpis = computed<Loadable<KpiView>>(() =>
    this.serverMode ? this.serverKpis() : mapLoadable(this.orderData(), (o) => computeKpis(o.items)),
  );

  protected readonly sales = computed<Loadable<SalesView>>(() => {
    if (this.serverMode) return this.serverSales();
    const { from, to } = this.period();
    const g = this.granularity();
    return mapLoadable(this.orderData(), (o) => computeSales(o.items, from, to, g));
  });

  // ---------- products (D4: server only) ----------
  protected readonly topProducts = toSignal(
    this.isBrowser && this.serverMode
      ? toObservable(computed(() => ({ p: this.period(), r: this.reload() }))).pipe(
          switchMap(({ p }): Observable<Loadable<TopProductsDto>> => toLoadable(this.analytics.topProducts(p.from, p.to))),
        )
      : NEVER,
    { initialValue: LOADING as Loadable<TopProductsDto> },
  );

  // ---------- profit (D5: server only, from the cost fixed when each order was confirmed) ----------
  protected readonly profit = toSignal(
    this.isBrowser && this.serverMode
      ? toObservable(computed(() => ({ p: this.period(), r: this.reload() }))).pipe(
          switchMap(({ p }): Observable<Loadable<ProfitDto>> => toLoadable(this.analytics.profit(p.from, p.to))),
        )
      : NEVER,
    { initialValue: LOADING as Loadable<ProfitDto> },
  );

  // ---------- inventory snapshot ----------
  protected readonly inventory = toSignal(
    this.isBrowser ? this.reload$.pipe(switchMap(() => toLoadable(this.analytics.loadInventoryFromLists()))) : NEVER,
    { initialValue: LOADING as Loadable<InventoryAnalyticsDto> },
  );

  // ---------- latest orders (newest first) ----------
  protected readonly latest = toSignal(
    this.isBrowser ? this.reload$.pipe(switchMap(() => toLoadable(this.loadLatest()))) : NEVER,
    { initialValue: LOADING as Loadable<OrderListItemDto[]> },
  );

  // ---------- chart inputs ----------
  protected readonly revenuePoints = computed<TrendDatum[]>(() => {
    const s = this.sales();
    return s.status === 'ready' ? s.data.series.map((p) => ({ start: p.start, value: p.revenue })) : [];
  });
  protected readonly orderPoints = computed<TrendDatum[]>(() => {
    const s = this.sales();
    return s.status === 'ready' ? s.data.series.map((p) => ({ start: p.start, value: p.orders })) : [];
  });
  protected readonly statusBars = computed<BarItem[]>(() => {
    const s = this.sales();
    this.language.lang(); // re-label when the language changes
    if (s.status !== 'ready') return [];
    return ORDER_STATUSES.map((st) => ({
      label: this.language.translate(ORDER_STATUS_KEYS[st]),
      value: s.data.statusCounts[st] ?? 0,
      url: ['/admin/orders'],
    }));
  });

  /** Expired + expiring, soonest first, at most 10 rows */
  protected readonly batchRows = computed(() => {
    const inv = this.inventory();
    if (inv.status !== 'ready') return [];
    return [...inv.data.expiredBatches, ...inv.data.expiringBatches]
      .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))
      .slice(0, 10);
  });

  protected stockBars(lines: { medicineId: number; name: string; stock: number }[]): BarItem[] {
    return lines.map((l) => ({ label: l.name, value: l.stock, url: ['/admin/medicines', l.medicineId] }));
  }

  protected topProductBars(data: TopProductsDto): BarItem[] {
    return data.products.map((p) => ({ label: p.name, value: p.unitsSold }));
  }

  protected topCategoryBars(data: TopProductsDto): BarItem[] {
    return data.categories.map((c) => ({ label: c.name, value: c.revenue }));
  }

  // ---------- actions ----------
  protected setPreset(value: string): void {
    this.navigate({ range: value === '30d' ? null : value, ...(value === 'custom' ? {} : { from: null, to: null }) });
  }

  protected setCustom(from: string, to: string): void {
    if (!fromDateInput(from) || !fromDateInput(to) || from > to) return;
    this.navigate({ range: 'custom', from, to });
  }

  protected setGroup(value: string): void {
    this.navigate({ group: value === 'auto' ? null : value });
  }

  protected refresh(): void {
    this.reload.update((n) => n + 1);
  }

  private navigate(params: Record<string, string | null>): void {
    this.router.navigate([], { queryParams: params, queryParamsHandling: 'merge', replaceUrl: true });
  }

  /** The backend sorts orders oldest first: ask for the LAST page and reverse it */
  private loadLatest(): Observable<OrderListItemDto[]> {
    return this.orders.list({ pageIndex: 1, pageSize: LATEST }).pipe(
      switchMap((first) => (first.totalPage > 1 ? this.orders.list({ pageIndex: first.totalPage, pageSize: LATEST }) : of(first))),
      map((page) => [...page.items].reverse()),
    );
  }
}
