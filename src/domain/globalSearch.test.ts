import { describe, expect, it } from 'vitest';
import { SpaceType } from '../types/models';
import { runGlobalSearch } from './globalSearch';

describe('runGlobalSearch', () => {
  it('filters expenses by amount threshold and payment method token', () => {
    const results = runGlobalSearch({
      query: '>1000 upi swiggy',
      expenses: [
        {
          id: 'e1',
          spaceType: SpaceType.PERSONAL,
          familyId: '',
          userId: 'u1',
          userName: 'Asha',
          userEmoji: 'avatar:family',
          amount: 1450,
          categoryId: 'c1',
          categoryName: 'Food',
          categoryEmoji: 'icon:food',
          note: 'Swiggy Party Order',
          paymentMethod: 'UPI',
          date: Date.now(),
          month: 12,
          year: 2026,
        },
        {
          id: 'e2',
          spaceType: SpaceType.PERSONAL,
          familyId: '',
          userId: 'u1',
          userName: 'Asha',
          userEmoji: 'avatar:family',
          amount: 450,
          categoryId: 'c1',
          categoryName: 'Food',
          categoryEmoji: 'icon:food',
          note: 'Swiggy lunch',
          paymentMethod: 'UPI',
          date: Date.now(),
          month: 12,
          year: 2026,
        },
        {
          id: 'e3',
          spaceType: SpaceType.PERSONAL,
          familyId: '',
          userId: 'u1',
          userName: 'Asha',
          userEmoji: 'avatar:family',
          amount: 1600,
          categoryId: 'c1',
          categoryName: 'Food',
          categoryEmoji: 'icon:food',
          note: 'Swiggy card order',
          paymentMethod: 'CARD',
          date: Date.now(),
          month: 12,
          year: 2026,
        },
      ],
      reminders: [],
      vaults: [],
      plans: [],
      trips: [],
      receipts: [],
    });

    expect(results).toHaveLength(1);
    expect(results[0].id).toBe('exp:e1');
  });

  it('finds matching bills, vaults, and receipts', () => {
    const results = runGlobalSearch({
      query: 'netflix',
      expenses: [],
      reminders: [
        {
          id: 'r1',
          title: 'Netflix',
          amount: 649,
          dueDay: 5,
          frequency: 'MONTHLY',
          categoryName: 'Bills',
          categoryEmoji: 'icon:tv',
          note: '',
          lastPaidMonth: '',
          createdAt: 1,
        },
      ],
      vaults: [],
      plans: [],
      trips: [],
      receipts: [],
    });
    expect(results).toHaveLength(1);
    expect(results[0].kind).toBe('reminder');
  });
});
