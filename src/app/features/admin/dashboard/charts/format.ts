import { TrendGranularity } from '../../../../core/models/dashboard.model';

export type Lang = 'ar' | 'en';

function locale(lang: Lang): string {
  return lang === 'ar' ? 'ar-EG' : 'en-GB';
}

/** 12,480  /  ١٢٬٤٨٠ */
export function formatNumber(value: number, lang: Lang, maxFractionDigits = 0): string {
  return new Intl.NumberFormat(locale(lang), { maximumFractionDigits: maxFractionDigits }).format(value);
}

/** Axis ticks: 0 / 500 / 1,000 below 10K, then 10K / 20K */
export function formatAxis(value: number, lang: Lang, maxTick: number): string {
  return maxTick >= 10_000
    ? new Intl.NumberFormat(locale(lang), { notation: 'compact', maximumFractionDigits: 1 }).format(value)
    : formatNumber(value, lang);
}

export function formatBucket(date: Date, granularity: TrendGranularity, lang: Lang): string {
  return date.toLocaleDateString(
    locale(lang),
    granularity === 'month' ? { month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' },
  );
}

/** Round "nice" ticks from 0 to >= max (about 4 steps) */
export function niceTicks(max: number, steps = 4, integer = false): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / steps;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const nice = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= raw) ?? raw;
  // counts (orders) never get a 0.5 tick
  const step = integer ? Math.max(1, Math.ceil(nice)) : nice;
  const top = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
  return ticks;
}

/** Percentage change, or null when there is no base to compare with */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
}
