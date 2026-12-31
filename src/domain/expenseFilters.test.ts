import { describe, expect, it } from 'vitest';
import { Expense, SpaceType } from '../types/models';
import { filterAndSortExpenses } from './expenseFilters';

const nowMs = new Date(2026, 11, 16, 12, 0, 0).getTime(); // Wed Dec 16, 2026

const sample: Expense[] = [
  {
    id: '1',
    spaceType: SpaceType.PERSONAL,
    familyId: '',
    userId: 'u1',
    userName: 'Aarav',
    userEmoji: 'avatar:family',
    categoryId: 'food',
    categoryName: 'Food',
    categoryEmoji: 'icon:food',
    amount: 450,
    note: 'Coffee & Lunch',
    month: 12,
    year: 2026,
    date: new Date(2026, 11, 15, 10, 0, 0).getTime(),
    paymentMethod: 'UPI',
  },
  {
    id: '2',
    spaceType: SpaceType.PERSONAL,
    familyId: '',
    userId: 'u1',
    userName: 'Aarav',
    userEmoji: 'avatar:family',
    categoryId: 'shopping',
    categoryName: 'Shopping',
    categoryEmoji: 'icon:shopping',
    amount: 2499,
    note: 'Shoes',
    month: 12,
    year: 2026,
    date: new Date(2026, 11, 10, 10, 0, 0).getTime(),
    paymentMethod: 'CARD',
  },
  {
    id: '3',
    spaceType: SpaceType.PERSONAL,
    familyId: '',
    userId: 'u1',
    userName: 'Aarav',
    userEmoji: 'avatar:family',
    categoryId: 'bills',
    categoryName: 'Bills',
    categoryEmoji: 'icon:bolt',
    amount: 1200,
    note: 'Broadband',
    month: 12,
    year: 2026,
    date: new Date(2026, 11, 14, 9, 0, 0).getTime(),
    paymentMethod: 'UPI',
  },
];

describe('filterAndSortExpenses', () => {
  it('filters by smart presets', () => {
    expect(
      filterAndSortExpenses(sample, {
        query: '',
        category: 'ALL',
        method: 'ALL',
        preset: 'gt1000',
        sortMode: 'newest',
        nowMs,
      }).map((e) => e.id)
    ).toEqual(['3', '2']);

    expect(
      filterAndSortExpenses(sample, {
        query: '',
        category: 'ALL',
        method: 'ALL',
        preset: 'thisWeek',
        sortMode: 'newest',
        nowMs,
      }).map((e) => e.id)
    ).toEqual(['1', '3']);

    expect(
      filterAndSortExpenses(sample, {
        query: '',
        category: 'ALL',
        method: 'ALL',
        preset: 'card',
        sortMode: 'newest',
        nowMs,
      }).map((e) => e.id)
    ).toEqual(['2']);
  });

  it('filters by min/max range and sorts highest first', () => {
    const res = filterAndSortExpenses(sample, {
      query: '',
      category: 'ALL',
      method: 'ALL',
      preset: 'none',
      minAmount: 500,
      maxAmount: 2600,
      sortMode: 'highest',
      nowMs,
    });
    expect(res.map((e) => e.id)).toEqual(['2', '3']);
  });
});
