import { describe, expect, it } from 'vitest';
import { computeSubscriptionOverview, isLikelySubscription } from './subscriptions';
import { Reminder } from '../types/models';

function makeReminder(id: string, title: string, amount: number, createdAt: number): Reminder {
  return {
    id,
    title,
    amount,
    dueDay: 10,
    frequency: 'MONTHLY',
    categoryName: 'Bills',
    categoryEmoji: 'icon:zap',
    note: '',
    lastPaidMonth: '',
    createdAt,
  };
}

describe('subscriptions domain', () => {
  it('detects likely subscriptions from reminder titles', () => {
    expect(isLikelySubscription(makeReminder('1', 'Netflix 4K', 649, 1))).toBe(true);
    expect(isLikelySubscription(makeReminder('2', 'Cult Gym', 1200, 1))).toBe(true);
    expect(isLikelySubscription(makeReminder('3', 'House Rent', 15000, 1))).toBe(false);
  });

  it('computes monthly/yearly totals and flags stale unreviewed subscriptions', () => {
    const now = new Date(2026, 3, 15, 12, 0, 0);
    const oldMs = now.getTime() - 75 * 86_400_000;
    const recentMs = now.getTime() - 10 * 86_400_000;

    const overview = computeSubscriptionOverview(
      [
        makeReminder('1', 'Netflix', 500, oldMs),
        makeReminder('2', 'Spotify', 100, oldMs),
        makeReminder('3', 'House Rent', 15000, recentMs),
      ],
      { '2': recentMs },
      {},
      now
    );

    expect(overview.items).toHaveLength(2);
    expect(overview.monthlyTotal).toBe(600);
    expect(overview.yearlyTotal).toBe(7200);
    expect(overview.needsReviewCount).toBe(1);
    expect(overview.items.find((i) => i.reminder.id === '1')?.needsReview).toBe(true);
    expect(overview.items.find((i) => i.reminder.id === '2')?.needsReview).toBe(false);
  });
});
