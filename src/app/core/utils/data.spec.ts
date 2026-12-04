import { parseUtc } from './date';

describe('parseUtc', () => {
  it('treats a date WITHOUT a zone as UTC (SQL Server DateTime)', () => {
    expect(parseUtc('2026-11-12T10:00:00')).toBe(Date.UTC(2026, 10, 12, 10, 0, 0));
  });

  it('respects an explicit zone', () => {
    expect(parseUtc('2026-11-12T10:00:00Z')).toBe(Date.UTC(2026, 10, 12, 10));
    expect(parseUtc('2026-11-12T12:00:00+02:00')).toBe(Date.UTC(2026, 10, 12, 10));
  });
});