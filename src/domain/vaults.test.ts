import { describe, expect, it } from 'vitest';
import { SavingsVault, SpaceType } from '../types/models';
import {
  applyVaultTransaction,
  computeVaultSummary,
  getVaultEtaText,
  MAX_VAULT_ACTIVITY,
} from './vaults';

function makeVault(overrides: Partial<SavingsVault> = {}): SavingsVault {
  return {
    id: 'v1',
    title: 'Emergency Fund',
    targetAmount: 100000,
    currentAmount: 25000,
    monthlyTarget: 5000,
    categoryEmoji: 'icon:health',
    accentColor: '#1B8A4E',
    spaceType: SpaceType.PERSONAL,
    targetDate: '2027-06',
    locked: false,
    note: '',
    recentActivity: [],
    createdAt: 1700000000000,
    ...overrides,
  };
}

describe('Savings Vault domain engine', () => {
  it('adds deposits with exact paise precision (0.10 + 0.20 = 0.30)', () => {
    const vault = makeVault({ currentAmount: 0.1 });
    const res = applyVaultTransaction(vault, {
      id: 'tx1',
      type: 'DEPOSIT',
      amount: 0.2,
      note: 'Round up',
      createdAt: 1700000001000,
    });
    expect(res.nextAmount).toBe(0.3);
    expect(res.nextActivity).toHaveLength(1);
    expect(res.nextActivity[0]).toMatchObject({
      type: 'DEPOSIT',
      amount: 0.2,
      note: 'Round up',
    });
  });

  it('subtracts withdrawals accurately and blocks overdrafts', () => {
    const vault = makeVault({ currentAmount: 1000.5 });
    const res = applyVaultTransaction(vault, {
      id: 'tx2',
      type: 'WITHDRAW',
      amount: 400.25,
      createdAt: 1700000002000,
    });
    expect(res.nextAmount).toBe(600.25);

    expect(() =>
      applyVaultTransaction(vault, {
        id: 'tx3',
        type: 'WITHDRAW',
        amount: 1000.51,
        createdAt: 1700000003000,
      })
    ).toThrow(/Cannot withdraw more/);
  });

  it('bounds recentActivity to MAX_VAULT_ACTIVITY', () => {
    const existing = Array.from({ length: MAX_VAULT_ACTIVITY }, (_, i) => ({
      id: `old_${i}`,
      type: 'DEPOSIT' as const,
      amount: 100,
      note: '',
      createdAt: 1700000000000 - i * 1000,
    }));
    const vault = makeVault({ currentAmount: 5000, recentActivity: existing });
    const res = applyVaultTransaction(vault, {
      id: 'newest',
      type: 'DEPOSIT',
      amount: 500,
      createdAt: 1700000099999,
    });
    expect(res.nextActivity).toHaveLength(MAX_VAULT_ACTIVITY);
    expect(res.nextActivity[0].id).toBe('newest');
  });

  it('computes accurate summary totals and ETA labels', () => {
    const vaults = [
      makeVault({ id: 'a', currentAmount: 30000, targetAmount: 60000, monthlyTarget: 5000, spaceType: SpaceType.PERSONAL }),
      makeVault({ id: 'b', currentAmount: 20000, targetAmount: 20000, monthlyTarget: 2000, spaceType: SpaceType.FAMILY }),
    ];
    const all = computeVaultSummary(vaults, 'ALL');
    expect(all.totalCount).toBe(2);
    expect(all.activeCount).toBe(1);
    expect(all.completedCount).toBe(1);
    expect(all.totalSaved).toBe(50000);
    expect(all.totalTarget).toBe(80000);
    expect(all.totalMonthlyTarget).toBe(5000);
    expect(all.overallPct).toBeCloseTo(62.5);

    expect(getVaultEtaText(vaults[1])).toBe('Goal reached');
    expect(getVaultEtaText(vaults[0], new Date(2026, 0, 15))).toBe('6 mo · Jul 2026');
  });
});
