import { dateOnly, officeLocalToUtc } from './office-time';

describe('officeLocalToUtc', () => {
  it('converts office wall-clock time to UTC (Asia/Kolkata is UTC+5:30)', () => {
    expect(officeLocalToUtc('2026-12-16', '10:30', 'Asia/Kolkata').toISOString()).toBe('2026-12-16T05:00:00.000Z');
  });

  it('handles a time that falls on the previous UTC day', () => {
    expect(officeLocalToUtc('2026-12-16', '02:00', 'Asia/Kolkata').toISOString()).toBe('2026-12-15T20:30:00.000Z');
  });

  it('follows daylight saving time', () => {
    expect(officeLocalToUtc('2026-01-15', '09:00', 'Europe/London').toISOString()).toBe('2026-01-15T09:00:00.000Z');
    expect(officeLocalToUtc('2026-07-15', '09:00', 'Europe/London').toISOString()).toBe('2026-07-15T08:00:00.000Z');
  });
});

describe('dateOnly', () => {
  it('is midnight UTC of that calendar date', () => {
    expect(dateOnly('2026-12-16').toISOString()).toBe('2026-12-16T00:00:00.000Z');
  });
});
