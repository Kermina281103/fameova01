/**
 * Small date helpers working on LOCAL calendar days (the admin's own time zone).
 * Backend dates are UTC without a zone: always go through parseUtc() for those.
 */
import { parseUtc } from './date';

const DAY_MS = 86_400_000;

/** 2026-11-17 (for <input type="date"> and for query strings) */
export function toDateInput(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** "2026-11-17" -> local midnight */
export function fromDateInput(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

/** Whole calendar days from today to the given day (negative = in the past) */
export function daysFromToday(date: Date): number {
  return Math.round((startOfDay(date).getTime() - startOfDay(new Date()).getTime()) / DAY_MS);
}

/**
 * Batch expiry dates are calendar dates ("2027-05-31T00:00:00"):
 * read only the date part so no time zone can move them to another day.
 */
export function expiryDay(value: string): Date | null {
  return fromDateInput(value.slice(0, 10));
}

/** A backend DateTime that is really set (not default(DateTime) = 0001-01-01) */
export function validDate(value: string | null | undefined): string | null {
  if (!value || value.startsWith('0001-')) return null;
  return Number.isNaN(parseUtc(value)) ? null : value;
}
