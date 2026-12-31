import { describe, expect, it } from 'vitest';
import {
  addCalendarDays,
  diffCalendarDays,
  formatCalendarDate,
  getCalendarDateParts,
  getDaysInMonth,
  getIsoWeekday,
  getIsoWeekStart,
  isLeapYear,
  parseCalendarDateParts,
} from './dates';

describe('date and timezone engine', () => {
  it('handles leap year rules including century exceptions', () => {
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2026)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);
    expect(isLeapYear(1900)).toBe(false);
    expect(getDaysInMonth(2, 2024)).toBe(29);
    expect(getDaysInMonth(2, 2026)).toBe(28);
    expect(getDaysInMonth(4, 2026)).toBe(30);
  });

  it('prevents UTC shifting for early-morning IST (Asia/Kolkata) entries', () => {
    // 2026-04-30T20:00:00Z is already 2026-05-01 01:30 AM in Asia/Kolkata
    const instant = Date.UTC(2026, 3, 30, 20, 0, 0);
    expect(formatCalendarDate(instant, 'UTC')).toBe('2026-04-30');
    expect(formatCalendarDate(instant, 'Asia/Kolkata')).toBe('2026-05-01');
    const parts = getCalendarDateParts(instant, 'Asia/Kolkata');
    expect(parts).toEqual({ year: 2026, month: 5, day: 1 });
  });

  it('strictly validates calendar dates', () => {
    expect(parseCalendarDateParts('2024-02-29')).toEqual({ year: 2024, month: 2, day: 29 });
    expect(parseCalendarDateParts('2026-02-29')).toBeNull();
    expect(parseCalendarDateParts('2026-04-31')).toBeNull();
    expect(parseCalendarDateParts('1999-12-31')).toBeNull();
  });

  it('computes DST-safe calendar day differences and ISO week starts', () => {
    expect(
      diffCalendarDays({ year: 2026, month: 3, day: 9 }, { year: 2026, month: 3, day: 8 })
    ).toBe(1);
    expect(
      addCalendarDays({ year: 2024, month: 2, day: 28 }, 1)
    ).toEqual({ year: 2024, month: 2, day: 29 });
    expect(
      addCalendarDays({ year: 2026, month: 2, day: 28 }, 1)
    ).toEqual({ year: 2026, month: 3, day: 1 });

    // 2026-04-12 is a Sunday -> ISO weekday 7 -> week start Monday 2026-04-06
    expect(getIsoWeekday({ year: 2026, month: 4, day: 12 })).toBe(7);
    expect(getIsoWeekStart({ year: 2026, month: 4, day: 12 })).toEqual({
      year: 2026,
      month: 4,
      day: 6,
    });
  });
});
