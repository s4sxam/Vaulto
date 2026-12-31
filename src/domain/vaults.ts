import { SavingsVault, SpaceType, VaultActivity, VaultActivityType } from '../types/models';
import {
  addAmounts,
  assertValidAmount,
  subtractAmounts,
  sumAmounts,
} from './money';

export const MAX_VAULT_ACTIVITY = 15;

export interface VaultTransactionResult {
  nextAmount: number;
  nextActivity: VaultActivity[];
}

/**
 * Pure, integer-minor-unit-safe deposit or withdrawal transition for a SavingsVault.
 */
export function applyVaultTransaction(
  vault: Pick<SavingsVault, 'currentAmount' | 'recentActivity'>,
  tx: {
    id: string;
    type: VaultActivityType;
    amount: number;
    note?: string;
    createdAt: number;
  }
): VaultTransactionResult {
  const validAmount = assertValidAmount(tx.amount, {
    min: 0.01,
    max: 100_000_000,
    label: tx.type === 'DEPOSIT' ? 'Deposit amount' : 'Withdrawal amount',
  });

  if (tx.type === 'WITHDRAW') {
    const remaining = subtractAmounts(vault.currentAmount, validAmount);
    if (remaining < 0) {
      throw new Error('Cannot withdraw more than the current vault balance.');
    }
    const entry: VaultActivity = {
      id: tx.id,
      type: 'WITHDRAW',
      amount: validAmount,
      note: (tx.note ?? '').trim().slice(0, 60),
      createdAt: tx.createdAt,
    };
    return {
      nextAmount: remaining,
      nextActivity: [entry, ...vault.recentActivity].slice(0, MAX_VAULT_ACTIVITY),
    };
  }

  const nextAmount = addAmounts(vault.currentAmount, validAmount);
  if (nextAmount > 100_000_000) {
    throw new Error('Vault balance cannot exceed ₹10,00,00,000.');
  }
  const entry: VaultActivity = {
    id: tx.id,
    type: 'DEPOSIT',
    amount: validAmount,
    note: (tx.note ?? '').trim().slice(0, 60),
    createdAt: tx.createdAt,
  };
  return {
    nextAmount,
    nextActivity: [entry, ...vault.recentActivity].slice(0, MAX_VAULT_ACTIVITY),
  };
}

export interface VaultSummary {
  totalCount: number;
  activeCount: number;
  completedCount: number;
  totalSaved: number;
  totalTarget: number;
  totalMonthlyTarget: number;
  overallPct: number;
}

export function computeVaultSummary(
  vaults: readonly SavingsVault[],
  spaceFilter: SpaceType | 'ALL' = 'ALL'
): VaultSummary {
  const scoped =
    spaceFilter === 'ALL'
      ? vaults
      : vaults.filter((v) => v.spaceType === spaceFilter);

  const totalSaved = sumAmounts(scoped.map((v) => v.currentAmount));
  const totalTarget = sumAmounts(scoped.map((v) => v.targetAmount));
  const totalMonthlyTarget = sumAmounts(
    scoped
      .filter((v) => v.currentAmount < v.targetAmount)
      .map((v) => v.monthlyTarget)
  );
  const completedCount = scoped.filter(
    (v) => v.targetAmount > 0 && v.currentAmount >= v.targetAmount
  ).length;
  const activeCount = scoped.length - completedCount;
  const overallPct =
    totalTarget > 0 ? Math.min((totalSaved / totalTarget) * 100, 100) : 0;

  return {
    totalCount: scoped.length,
    activeCount,
    completedCount,
    totalSaved,
    totalTarget,
    totalMonthlyTarget,
    overallPct,
  };
}

export function getVaultEtaText(vault: SavingsVault, now: Date = new Date()): string {
  const remaining = Math.max(subtractAmounts(vault.targetAmount, vault.currentAmount), 0);
  if (remaining === 0) return 'Goal reached';
  if (vault.monthlyTarget <= 0) return 'Flexible pace';
  const months = Math.ceil(remaining / vault.monthlyTarget);
  const eta = new Date(now.getFullYear(), now.getMonth() + months, 1);
  const label = eta.toLocaleString('en-US', { month: 'short', year: 'numeric' });
  return `${months} mo · ${label}`;
}
