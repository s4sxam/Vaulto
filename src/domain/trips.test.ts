import { describe, expect, it } from 'vitest';
import { computeTripSummary } from './trips';

describe('computeTripSummary', () => {
  it('calculates spent, remaining, pctUsed, and daily burn', () => {
    const res = computeTripSummary({
      budget: 25000,
      startDate: '2026-12-20',
      endDate: '2026-12-24',
      items: [
        { id: '1', title: 'Flights', amount: 12000, categoryName: 'Transport', date: 1000 },
        { id: '2', title: 'Hotel', amount: 8000, categoryName: 'Other', date: 2000 },
      ],
    });
    expect(res.spent).toBe(20000);
    expect(res.remaining).toBe(5000);
    expect(res.pctUsed).toBe(80);
    expect(res.daysTotal).toBe(5);
    expect(res.dailyBurn).toBe(4000);
    expect(res.isOverBudget).toBe(false);
  });

  it('flags over-budget trips accurately', () => {
    const res = computeTripSummary({
      budget: 5000,
      startDate: '',
      endDate: '',
      items: [{ id: '1', title: 'Dinner', amount: 6200, categoryName: 'Food', date: 1000 }],
    });
    expect(res.isOverBudget).toBe(true);
    expect(res.remaining).toBe(-1200);
    expect(res.pctUsed).toBe(100);
  });
});
