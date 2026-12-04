import { TranslationKey } from '../../../core/i18n/translations';
import { EXPIRY_WARNING_DAYS, LOW_STOCK_THRESHOLD } from '../../../core/models/medicine.model';
import { daysFromToday, expiryDay } from '../../../core/utils/calendar';

export type Tone = 'success' | 'warning' | 'danger';

export function stockTone(stock: number): Tone {
  if (stock <= 0) return 'danger';
  return stock <= LOW_STOCK_THRESHOLD ? 'warning' : 'success';
}

export function stockLabel(stock: number): TranslationKey {
  if (stock <= 0) return 'inventory.outOfStock';
  return stock <= LOW_STOCK_THRESHOLD ? 'inventory.lowStock' : 'inventory.inStock';
}

export interface ExpiryInfo {
  state: 'expired' | 'expiring' | 'ok' | 'unknown';
  /** days until expiry (negative = days since) */
  days: number;
  tone: Tone;
  label: TranslationKey;
}

export function expiryInfo(expiryDate: string): ExpiryInfo {
  const day = expiryDay(expiryDate);
  if (!day) return { state: 'unknown', days: 0, tone: 'warning', label: 'status.unknown' };
  const days = daysFromToday(day);
  if (days <= 0) return { state: 'expired', days, tone: 'danger', label: 'batch.expired' };
  if (days <= EXPIRY_WARNING_DAYS) return { state: 'expiring', days, tone: 'warning', label: 'batch.expiresIn' };
  return { state: 'ok', days, tone: 'success', label: 'batch.valid' };
}
