import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, input, signal } from '@angular/core';
import { LanguageService } from '../../../../core/i18n/language.service';
import { TranslationKey } from '../../../../core/i18n/translations';
import { TrendGranularity } from '../../../../core/models/dashboard.model';
import { TranslatePipe } from '../../../../shared/pipes/translate.pipe';
import { formatAxis, formatBucket, formatNumber, niceTicks } from './format';

export interface TrendDatum {
  start: Date;
  value: number;
}

// The SVG is drawn at the card's real width (measured), with a fixed height,
// so text and marks keep their size on every screen.
const H = 240;
const PAD = { top: 22, right: 16, bottom: 30, left: 52 };
const PLOT_H = H - PAD.top - PAD.bottom;

/**
 * One series over time.
 *  - kind="area":   2px line + 10% wash, end dot + end label, crosshair tooltip
 *  - kind="column": thin columns (<= 24 units), rounded data-end, per-column tooltip
 * Keyboard: focus the chart, then ← / → move through the points.
 * A data table (<details>) repeats every value, so the tooltip never gates information.
 * Time runs left -> right in both languages (dir="ltr" on the SVG).
 */
@Component({
  selector: 'app-trend-chart',
  imports: [TranslatePipe],
  template: `
    <div
      class="chart"
      tabindex="0"
      role="group"
      [attr.aria-label]="title() | t"
      (keydown)="onKey($event)"
      (focus)="active() === null && setActive(points().length - 1)"
      (blur)="active.set(null)">
      <svg [attr.viewBox]="'0 0 ' + W() + ' ' + H" dir="ltr" preserveAspectRatio="xMidYMid meet" (pointermove)="onPointer($event)" (pointerleave)="active.set(null)">
        <!-- grid + y ticks -->
        @for (t of ticks(); track t) {
          <line class="grid" [attr.x1]="PAD.left" [attr.x2]="W() - PAD.right" [attr.y1]="y(t)" [attr.y2]="y(t)" />
          <text class="tick" [attr.x]="PAD.left - 8" [attr.y]="y(t) + 4" text-anchor="end">{{ axis(t) }}</text>
        }
        <!-- x labels -->
        @for (i of xLabelIndexes(); track i) {
          <text class="tick" [attr.x]="x(i)" [attr.y]="H - 8" text-anchor="middle">{{ bucketLabel(i) }}</text>
        }

        @if (kind() === 'area') {
          <path class="wash" [attr.d]="areaPath()" />
          <path class="line" [attr.d]="linePath()" />
          @if (active() !== null) {
            <line class="crosshair" [attr.x1]="x(active()!)" [attr.x2]="x(active()!)" [attr.y1]="PAD.top" [attr.y2]="H - PAD.bottom" />
            <circle class="dot" [attr.cx]="x(active()!)" [attr.cy]="y(points()[active()!].value)" r="5" />
          } @else if (points().length) {
            <circle class="dot" [attr.cx]="x(last())" [attr.cy]="y(points()[last()].value)" r="5" />
            <text class="end-label" [attr.x]="x(last())" [attr.y]="y(points()[last()].value) - 10" text-anchor="end">{{ value(points()[last()].value) }}</text>
          }
        } @else {
          @for (p of points(); track $index) {
            <path class="column" [class.on]="active() === $index" [attr.d]="columnPath($index)" />
          }
        }
      </svg>

      @if (active() !== null) {
        @let p = points()[active()!];
        <div class="tip" [style.left.%]="(x(active()!) / W()) * 100" [class.flip]="x(active()!) > W() * 0.7">
          <strong>{{ value(p.value) }}</strong>
          <span>{{ bucketLabel(active()!) }}</span>
        </div>
      }

      @if (isEmpty()) {
        <div class="empty">{{ emptyKey() | t }}</div>
      }
    </div>

    <details class="table-view">
      <summary>{{ 'dash.showTable' | t }}</summary>
      <table>
        <thead><tr><th>{{ 'admin.colDate' | t }}</th><th class="num">{{ valueKey() | t }}</th></tr></thead>
        <tbody>
          @for (p of points(); track $index) {
            <tr><td>{{ bucketLabel($index) }}</td><td class="num">{{ value(p.value) }}</td></tr>
          }
        </tbody>
      </table>
    </details>
  `,
  styles: `
    :host { display: grid; gap: var(--space-2); --viz-series: #a84e3c; --viz-grid: #ede4dd; }
    .chart { position: relative; border-radius: var(--radius-sm); }
    .chart:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 4px; }
    svg { display: block; width: 100%; height: auto; overflow: visible; touch-action: pan-y; }
    .grid { stroke: var(--viz-grid); stroke-width: 1; }
    .tick { fill: var(--color-muted); font-size: 11px; font-variant-numeric: tabular-nums; }
    .line { fill: none; stroke: var(--viz-series); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
    .wash { fill: var(--viz-series); opacity: 0.1; }
    .dot { fill: var(--viz-series); stroke: #fff; stroke-width: 2; }
    .end-label { fill: var(--color-text); font-size: 12px; font-weight: 700; }
    .crosshair { stroke: var(--color-muted); stroke-width: 1; }
    .column { fill: var(--viz-series); transition: opacity var(--transition); }
    .column.on { opacity: 0.75; }
    .tip { position: absolute; top: 0; transform: translateX(8px); display: grid; gap: 1px; padding: 6px 10px; border-radius: var(--radius-sm); background: var(--color-surface); border: 1px solid var(--color-border); box-shadow: var(--shadow-md); pointer-events: none; white-space: nowrap; font-size: var(--font-size-xs); }
    .tip.flip { transform: translateX(calc(-100% - 8px)); }
    .tip strong { font-size: var(--font-size-sm); }
    .tip span { color: var(--color-muted); }
    .empty { position: absolute; inset: 0; display: grid; place-items: center; color: var(--color-muted); font-size: var(--font-size-sm); pointer-events: none; }
    .table-view summary { width: fit-content; color: var(--color-primary); font-size: var(--font-size-xs); font-weight: 600; cursor: pointer; }
    .table-view table { width: 100%; margin-top: var(--space-2); border-collapse: collapse; font-size: var(--font-size-xs); }
    .table-view th, .table-view td { padding: 4px 0; border-bottom: 1px solid var(--color-border); text-align: start; }
    .table-view .num { text-align: end; font-variant-numeric: tabular-nums; }
  `,
})
export class TrendChart {
  private readonly language = inject(LanguageService);

  readonly points = input.required<TrendDatum[]>();
  readonly kind = input<'area' | 'column'>('area');
  readonly granularity = input<TrendGranularity>('day');
  /** money values get 2 decimals in the tooltip and table */
  readonly money = input(false);
  readonly title = input.required<TranslationKey>();
  readonly valueKey = input.required<TranslationKey>();
  readonly emptyKey = input<TranslationKey>('dash.noData');

  /** measured width of the chart (720 until the browser measures it) */
  private readonly width = signal(720);
  protected readonly H = H;
  protected readonly PAD = PAD;
  protected readonly active = signal<number | null>(null);

  protected readonly ticks = computed(() => niceTicks(Math.max(0, ...this.points().map((p) => p.value)), 4, !this.money()));
  private readonly top = computed(() => this.ticks()[this.ticks().length - 1] || 1);
  protected readonly isEmpty = computed(() => this.points().every((p) => p.value === 0));
  protected readonly last = computed(() => this.points().length - 1);
  private readonly slot = computed(() => (this.W() - PAD.left - PAD.right) / Math.max(1, this.points().length));

  constructor() {
    const host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    const destroyRef = inject(DestroyRef);
    // browser only: follow the card width
    afterNextRender(() => {
      const measure = () => this.width.set(Math.max(320, Math.round(host.clientWidth)));
      measure();
      const observer = new ResizeObserver(measure);
      observer.observe(host);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  protected readonly W = this.width.asReadonly();

  /** At most ~6 x labels, evenly spread, always including the last */
  protected readonly xLabelIndexes = computed(() => {
    const n = this.points().length;
    if (!n) return [];
    const every = Math.max(1, Math.ceil(n / 6));
    const out: number[] = [];
    for (let i = n - 1; i >= 0; i -= every) out.unshift(i);
    return out;
  });

  protected x(i: number): number {
    return PAD.left + this.slot() * (i + 0.5);
  }

  protected y(v: number): number {
    return PAD.top + PLOT_H * (1 - v / this.top());
  }

  protected readonly linePath = computed(() =>
    this.points()
      .map((p, i) => `${i ? 'L' : 'M'}${this.x(i).toFixed(1)},${this.y(p.value).toFixed(1)}`)
      .join(' '),
  );

  protected readonly areaPath = computed(() => {
    const n = this.points().length;
    if (!n) return '';
    const base = this.y(0).toFixed(1);
    return `${this.linePath()} L${this.x(n - 1).toFixed(1)},${base} L${this.x(0).toFixed(1)},${base} Z`;
  });

  /** Column with a 4-unit rounded data-end and a square foot on the baseline */
  protected columnPath(i: number): string {
    const v = this.points()[i].value;
    if (v <= 0) return '';
    const w = Math.min(24, this.slot() * 0.6);
    const x0 = this.x(i) - w / 2;
    const yTop = this.y(v);
    const yBase = this.y(0);
    const r = Math.min(4, w / 2, yBase - yTop);
    return `M${x0},${yBase} V${yTop + r} Q${x0},${yTop} ${x0 + r},${yTop} H${x0 + w - r} Q${x0 + w},${yTop} ${x0 + w},${yTop + r} V${yBase} Z`;
  }

  protected axis(v: number): string {
    return formatAxis(v, this.language.lang(), this.top());
  }

  protected value(v: number): string {
    return formatNumber(v, this.language.lang(), this.money() ? 2 : 0);
  }

  protected bucketLabel(i: number): string {
    const p = this.points()[i];
    return p ? formatBucket(p.start, this.granularity(), this.language.lang()) : '';
  }

  /** Crosshair snaps to the nearest bucket; the whole plot is the hit area */
  protected onPointer(event: PointerEvent): void {
    const svg = event.currentTarget as SVGSVGElement;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !this.points().length) return;
    const vx = ((event.clientX - rect.left) / rect.width) * this.W();
    const i = Math.round((vx - PAD.left) / this.slot() - 0.5);
    this.setActive(i);
  }

  protected onKey(event: KeyboardEvent): void {
    // time runs left -> right on screen in both languages, so the arrows don't flip
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    this.setActive((this.active() ?? this.last()) + step);
  }

  protected setActive(i: number): void {
    const n = this.points().length;
    this.active.set(n ? Math.min(n - 1, Math.max(0, i)) : null);
  }
}
