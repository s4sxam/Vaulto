import { describe, expect, it } from 'vitest';
import {
  guessCategoryFromMerchant,
  parseFlexibleDate,
  parseImportStatement,
} from './csvImport';
import { Category, Expense, SpaceType } from '../types/models';

const CATEGORIES: Category[] = [
  { id: 'c1', name: 'Food', emoji: 'icon:food', colorHex: '#FF6B00', isDefault: true },
  { id: 'c2', name: 'Transport', emoji: 'icon:transport', colorHex: '#3A86FF', isDefault: true },
  { id: 'c3', name: 'Shopping', emoji: 'icon:shopping', colorHex: '#8B2FC9', isDefault: true },
  { id: 'c4', name: 'Bills', emoji: 'icon:bolt', colorHex: '#1B8A4E', isDefault: true },
  { id: 'c5', name: 'Other', emoji: 'icon:tag', colorHex: '#64748B', isDefault: true },
];

describe('csvImport domain', () => {
  it('guesses categories from Indian merchant names', () => {
    expect(guessCategoryFromMerchant('UPI-SWIGGY INSTAMART', CATEGORIES)).toBe('Food');
    expect(guessCategoryFromMerchant('UBER TRIP MUMBAI', CATEGORIES)).toBe('Transport');
    expect(guessCategoryFromMerchant('AMAZON PAY IN', CATEGORIES)).toBe('Shopping');
    expect(guessCategoryFromMerchant('NETFLIX SUBSCRIPTION', CATEGORIES)).toBe('Bills');
    expect(guessCategoryFromMerchant('UNKNOWN VENDOR', CATEGORIES)).toBe('Other');
  });

  it('parses DD/MM/YYYY bank dates cleanly', () => {
    const ms = parseFlexibleDate('15/04/2026');
    expect(ms).not.toBeNull();
    const d = new Date(ms!);
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth() + 1).toBe(4);
    expect(d.getDate()).toBe(15);
  });

  it('parses bank statement CSV, skips credits, guesses categories, and flags duplicates', () => {
    const existing: Expense[] = [
      {
        id: 'ex1',
        spaceType: SpaceType.PERSONAL,
        familyId: '',
        userId: 'u1',
        userName: 'Test',
        userEmoji: 'avatar:family',
        categoryId: 'c1',
        categoryName: 'Food',
        categoryEmoji: 'icon:food',
        amount: 450,
        note: 'Swiggy Order',
        month: 4,
        year: 2026,
        date: new Date(2026, 3, 15, 12, 0, 0).getTime(),
        paymentMethod: 'UPI',
      },
    ];
    const csv = [
      'Date,Narration,Debit,Credit',
      '15/04/2026,Swiggy Order,450,',
      '16/04/2026,Salary Credit,,50000',
      '17/04/2026,Uber India Ride,320,',
    ].join('\n');

    const rows = parseImportStatement(csv, false, existing, CATEGORIES);
    expect(rows).toHaveLength(2);
    expect(rows[0].isDuplicate).toBe(true);
    expect(rows[0].selected).toBe(false);
    expect(rows[0].categoryName).toBe('Food');
    expect(rows[1].isDuplicate).toBe(false);
    expect(rows[1].selected).toBe(true);
    expect(rows[1].categoryName).toBe('Transport');
  });
});
