import { describe, expect, it } from 'vitest';
import { NetWorthItem } from '../types/models';
import { computeNetWorthSummary } from './netWorth';

function makeItem(overrides: Partial<NetWorthItem> = {}): NetWorthItem {
  return {
    id: 'nw1',
    kind: 'ASSET',
    category: 'CASH_BANK',
    title: 'Savings Account',
    amount: 100000,
    institution: 'HDFC Bank',
    note: '',
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    ...overrides,
  };
}

describe('Net Worth domain engine', () => {
  it('reconciles assets, liabilities, and net worth with exact paise precision', () => {
    const items: NetWorthItem[] = [
      makeItem({ id: 'a1', category: 'CASH_BANK', amount: 0.1 }),
      makeItem({ id: 'a2', category: 'INVESTMENTS', amount: 0.2 }),
      makeItem({ id: 'l1', kind: 'LIABILITY', category: 'CREDIT_CARD', amount: 0.05 }),
    ];
    const summary = computeNetWorthSummary(items);
    expect(summary.totalAssets).toBe(0.3);
    expect(summary.totalLiabilities).toBe(0.05);
    expect(summary.netWorth).toBe(0.25);
    expect(summary.liquidAssetsTotal).toBe(0.3);
    expect(summary.assetCount).toBe(2);
    expect(summary.liabilityCount).toBe(1);
    expect(summary.debtToAssetRatio).toBe(16.7);
  });

  it('handles negative net worth and empty state cleanly', () => {
    const empty = computeNetWorthSummary([]);
    expect(empty.netWorth).toBe(0);
    expect(empty.debtToAssetRatio).toBeNull();
    expect(empty.allocationByCategory).toEqual([]);

    const leveraged = computeNetWorthSummary([
      makeItem({ id: 'a1', category: 'PROPERTY', amount: 500000 }),
      makeItem({ id: 'l1', kind: 'LIABILITY', category: 'HOME_LOAN', amount: 800000 }),
    ]);
    expect(leveraged.netWorth).toBe(-300000);
    expect(leveraged.liquidAssetsTotal).toBe(0);
    expect(leveraged.debtToAssetRatio).toBe(160);
  });

  it('aggregates and sorts asset allocation slices descending', () => {
    const summary = computeNetWorthSummary([
      makeItem({ id: 'a1', category: 'CASH_BANK', amount: 25000 }),
      makeItem({ id: 'a2', category: 'CASH_BANK', amount: 25000 }),
      makeItem({ id: 'a3', category: 'INVESTMENTS', amount: 150000 }),
      makeItem({ id: 'a4', category: 'GOLD_OTHER', amount: 0 }),
    ]);
    expect(summary.allocationByCategory).toHaveLength(2);
    expect(summary.allocationByCategory[0]).toMatchObject({
      category: 'INVESTMENTS',
      value: 150000,
      pct: 75,
    });
    expect(summary.allocationByCategory[1]).toMatchObject({
      category: 'CASH_BANK',
      value: 50000,
      pct: 25,
    });
  });
});
