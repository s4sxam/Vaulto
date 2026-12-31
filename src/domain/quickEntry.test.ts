import { describe, expect, it } from 'vitest';
import { parseQuickEntry } from './quickEntry';

describe('parseQuickEntry', () => {
  const fixedNow = new Date(2026, 11, 31, 10, 0, 0);

  it('parses short one-line expense with payment method and relative date', () => {
    const parsed = parseQuickEntry('Coffee 180 UPI yesterday', fixedNow);
    expect(parsed).not.toBeNull();
    expect(parsed?.amount).toBe(180);
    expect(parsed?.note).toBe('Coffee');
    expect(parsed?.paymentMethod).toBe('UPI');
    expect(parsed?.dateStr).toBe('2026-12-30');
    expect(parsed?.isSms).toBe(false);
  });

  it('parses Indian bank UPI debit SMS alert', () => {
    const sms =
      'Rs.450.50 debited from A/c XX1234 to SWIGGY on 29-12-26 via UPI. Avl Bal Rs.12,340.00';
    const parsed = parseQuickEntry(sms, fixedNow);
    expect(parsed).not.toBeNull();
    expect(parsed?.amount).toBe(450.5);
    expect(parsed?.note.toLowerCase()).toContain('swiggy');
    expect(parsed?.paymentMethod).toBe('UPI');
    expect(parsed?.dateStr).toBe('2026-12-29');
    expect(parsed?.isSms).toBe(true);
  });

  it('parses ₹-prefixed card SMS', () => {
    const sms =
      'Spent ₹1,299.00 on Credit Card ending 4821 at AMAZON on 30-Dec-26. Ref 998877';
    const parsed = parseQuickEntry(sms, fixedNow);
    expect(parsed?.amount).toBe(1299);
    expect(parsed?.paymentMethod).toBe('CARD');
    expect(parsed?.note.toLowerCase()).toContain('amazon');
    expect(parsed?.dateStr).toBe('2026-12-30');
  });

  it('returns null when no valid amount exists', () => {
    expect(parseQuickEntry('Lunch with friends', fixedNow)).toBeNull();
  });
});
