import { describe, expect, it } from 'vitest';
import {
  extractMerchantKey,
  matchMerchantRule,
  upsertMerchantRule,
} from './merchantRules';

describe('merchantRules', () => {
  it('extracts clean merchant keyword ignoring stopwords and split tags', () => {
    expect(extractMerchantKey('Swiggy Instamart [Split w/ 2]')).toBe('swiggy instamart');
    expect(extractMerchantKey('Paid to zomato@hdfcbank via UPI')).toBe('zomato');
    expect(extractMerchantKey('12345')).toBeNull();
  });

  it('prefers longest matching pattern', () => {
    const rules = [
      { pattern: 'swiggy', categoryName: 'Food', updatedAt: 1 },
      { pattern: 'swiggy instamart', categoryName: 'Groceries', updatedAt: 2 },
    ];
    expect(matchMerchantRule('Swiggy Instamart order', rules)?.categoryName).toBe(
      'Groceries'
    );
    expect(matchMerchantRule('Swiggy lunch', rules)?.categoryName).toBe('Food');
  });

  it('upserts and deduplicates rules for the same merchant', () => {
    const initial = upsertMerchantRule([], 'Paid to Uber', 'Transport', 'UPI', 100);
    const updated = upsertMerchantRule(initial, 'Uber via UPI', 'Bills', 'CARD', 200);
    expect(updated).toHaveLength(1);
    expect(updated[0].categoryName).toBe('Bills');
    expect(updated[0].paymentMethod).toBe('CARD');
  });
});
