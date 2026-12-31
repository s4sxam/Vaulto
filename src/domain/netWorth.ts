import {
  NetWorthCategory,
  NetWorthItem,
  NetWorthKind,
} from '../types/models';
import { subtractAmounts, sumAmounts } from './money';

export interface NetWorthCategoryMeta {
  id: NetWorthCategory;
  kind: NetWorthKind;
  label: string;
  color: string;
  liquid?: boolean;
}

export const NET_WORTH_CATEGORIES: readonly NetWorthCategoryMeta[] = [
  { id: 'CASH_BANK', kind: 'ASSET', label: 'Cash & Bank', color: '#1B8A4E', liquid: true },
  { id: 'INVESTMENTS', kind: 'ASSET', label: 'Investments', color: '#3A86FF', liquid: true },
  { id: 'SAVINGS_VAULTS', kind: 'ASSET', label: 'Savings Vaults', color: '#0FA39A', liquid: true },
  { id: 'PROPERTY', kind: 'ASSET', label: 'Property', color: '#8B2FC9' },
  { id: 'GOLD_OTHER', kind: 'ASSET', label: 'Gold & Other', color: '#FF6B00' },
  { id: 'HOME_LOAN', kind: 'LIABILITY', label: 'Home Loan', color: '#E11D48' },
  { id: 'CAR_LOAN', kind: 'LIABILITY', label: 'Vehicle Loan', color: '#F97316' },
  { id: 'PERSONAL_LOAN', kind: 'LIABILITY', label: 'Personal Loan', color: '#A855F7' },
  { id: 'CREDIT_CARD', kind: 'LIABILITY', label: 'Credit Card', color: '#EF4444' },
  { id: 'OTHER_DEBT', kind: 'LIABILITY', label: 'Other Debt', color: '#64748B' },
];

export const ASSET_CATEGORIES = NET_WORTH_CATEGORIES.filter((c) => c.kind === 'ASSET');
export const LIABILITY_CATEGORIES = NET_WORTH_CATEGORIES.filter((c) => c.kind === 'LIABILITY');

export function getNetWorthCategoryMeta(category: NetWorthCategory): NetWorthCategoryMeta {
  return (
    NET_WORTH_CATEGORIES.find((c) => c.id === category) ?? NET_WORTH_CATEGORIES[0]
  );
}

export interface NetWorthAllocationSlice {
  category: NetWorthCategory;
  label: string;
  value: number;
  color: string;
  pct: number;
}

export interface NetWorthSummary {
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  liquidAssetsTotal: number;
  debtToAssetRatio: number | null; // percentage 0..Infinity, null if no assets
  assetCount: number;
  liabilityCount: number;
  allocationByCategory: NetWorthAllocationSlice[];
}

export const SYNCED_VAULTS_ITEM_ID = 'synced_savings_vaults';

/**
 * Pure minor-unit-safe Net Worth balance sheet summary calculation.
 */
export function computeNetWorthSummary(
  items: readonly NetWorthItem[]
): NetWorthSummary {
  const assets = items.filter((i) => i.kind === 'ASSET');
  const liabilities = items.filter((i) => i.kind === 'LIABILITY');

  const totalAssets = sumAmounts(assets.map((i) => i.amount));
  const totalLiabilities = sumAmounts(liabilities.map((i) => i.amount));
  const netWorth = subtractAmounts(totalAssets, totalLiabilities);

  const liquidAssetsTotal = sumAmounts(
    assets
      .filter((i) => Boolean(getNetWorthCategoryMeta(i.category).liquid))
      .map((i) => i.amount)
  );

  const debtToAssetRatio =
    totalAssets > 0 ? Math.round((totalLiabilities / totalAssets) * 1000) / 10 : null;

  const bucketAmounts = new Map<NetWorthCategory, number[]>();
  for (const a of assets) {
    if (a.amount <= 0) continue;
    const list = bucketAmounts.get(a.category) ?? [];
    list.push(a.amount);
    bucketAmounts.set(a.category, list);
  }

  const allocationByCategory: NetWorthAllocationSlice[] = Array.from(
    bucketAmounts.entries()
  )
    .map(([category, amounts]) => {
      const meta = getNetWorthCategoryMeta(category);
      const value = sumAmounts(amounts);
      const pct = totalAssets > 0 ? Math.round((value / totalAssets) * 1000) / 10 : 0;
      return {
        category,
        label: meta.label,
        value,
        color: meta.color,
        pct,
      };
    })
    .filter((s) => s.value > 0)
    .sort((a, b) => b.value - a.value);

  return {
    totalAssets,
    totalLiabilities,
    netWorth,
    liquidAssetsTotal,
    debtToAssetRatio,
    assetCount: assets.length,
    liabilityCount: liabilities.length,
    allocationByCategory,
  };
}
