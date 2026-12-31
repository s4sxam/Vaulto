import { describe, expect, it } from 'vitest';
import { addMonthsToDateStr, getWarrantyStatus } from './warranty';

describe('warranty helpers', () => {
  it('handles month-end overflow cleanly', () => {
    expect(addMonthsToDateStr('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonthsToDateStr('2026-05-15', 12)).toBe('2027-05-15');
  });

  it('classifies active, expiring, expired, and no-warranty items', () => {
    const now = new Date(2026, 11, 15);
    expect(
      getWarrantyStatus({ purchaseDate: '2026-01-15', warrantyMonths: 12 }, now).state
    ).toBe('active');
    expect(
      getWarrantyStatus({ purchaseDate: '2025-12-30', warrantyMonths: 12 }, now).state
    ).toBe('expiring');
    expect(
      getWarrantyStatus({ purchaseDate: '2024-01-01', warrantyMonths: 12 }, now).state
    ).toBe('expired');
    expect(
      getWarrantyStatus({ purchaseDate: '2026-01-01', warrantyMonths: 0 }, now).state
    ).toBe('none');
  });
});
