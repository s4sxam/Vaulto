import {
  Expense,
  FuturePlan,
  Reminder,
  SavingsVault,
  TripBudget,
  WarrantyItem,
} from '../types/models';

export type SearchResultKind =
  | 'expense'
  | 'reminder'
  | 'vault'
  | 'plan'
  | 'trip'
  | 'receipt';

export interface GlobalSearchResult {
  id: string;
  kind: SearchResultKind;
  title: string;
  subtitle: string;
  amount?: number;
  rawExpense?: Expense;
}

interface ParsedQuery {
  textTokens: string[];
  minAmount?: number;
  maxAmount?: number;
  method?: string;
}

function parseSearchQuery(raw: string): ParsedQuery {
  const parts = raw.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const textTokens: string[] = [];
  let minAmount: number | undefined;
  let maxAmount: number | undefined;
  let method: string | undefined;

  for (const part of parts) {
    const gt = part.match(/^>=?₹?(\d+(?:\.\d+)?)$/);
    const lt = part.match(/^<=?₹?(\d+(?:\.\d+)?)$/);
    if (gt) {
      minAmount = Number(gt[1]);
    } else if (lt) {
      maxAmount = Number(lt[1]);
    } else if (['upi', 'card', 'cash', 'bank'].includes(part)) {
      method = part;
    } else {
      textTokens.push(part);
    }
  }

  return { textTokens, minAmount, maxAmount, method };
}

function matchesTokens(haystack: string, tokens: readonly string[]): boolean {
  if (tokens.length === 0) return true;
  const lower = haystack.toLowerCase();
  return tokens.every((t) => lower.includes(t));
}

function matchesAmount(
  amount: number | undefined,
  minAmount: number | undefined,
  maxAmount: number | undefined
): boolean {
  if (minAmount === undefined && maxAmount === undefined) return true;
  if (amount === undefined) return false;
  if (minAmount !== undefined && amount < minAmount) return false;
  if (maxAmount !== undefined && amount > maxAmount) return false;
  return true;
}

export function runGlobalSearch(input: {
  query: string;
  expenses: readonly Expense[];
  reminders: readonly Reminder[];
  vaults: readonly SavingsVault[];
  plans: readonly FuturePlan[];
  trips: readonly TripBudget[];
  receipts: readonly WarrantyItem[];
  limit?: number;
}): GlobalSearchResult[] {
  const {
    query,
    expenses,
    reminders,
    vaults,
    plans,
    trips,
    receipts,
    limit = 24,
  } = input;
  const parsed = parseSearchQuery(query);
  const hasAnyFilter =
    parsed.textTokens.length > 0 ||
    parsed.minAmount !== undefined ||
    parsed.maxAmount !== undefined ||
    parsed.method !== undefined;

  if (!hasAnyFilter) return [];

  const results: GlobalSearchResult[] = [];

  for (const e of expenses) {
    if (parsed.method && (e.paymentMethod || '').toLowerCase() !== parsed.method) continue;
    if (!matchesAmount(e.amount, parsed.minAmount, parsed.maxAmount)) continue;
    const hay = `${e.note} ${e.categoryName} ${e.paymentMethod || ''} ${e.userName || ''}`;
    if (!matchesTokens(hay, parsed.textTokens)) continue;
    results.push({
      id: `exp:${e.id}`,
      kind: 'expense',
      title: e.note || e.categoryName,
      subtitle: `${e.categoryName} · ${e.paymentMethod || 'UPI'} · ${new Date(e.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`,
      amount: e.amount,
      rawExpense: e,
    });
  }

  if (!parsed.method) {
    for (const r of reminders) {
      if (!matchesAmount(r.amount, parsed.minAmount, parsed.maxAmount)) continue;
      if (!matchesTokens(`${r.title} ${r.note} ${r.categoryName}`, parsed.textTokens)) continue;
      results.push({
        id: `rem:${r.id}`,
        kind: 'reminder',
        title: r.title,
        subtitle: `Bill · Due day ${r.dueDay} · ${r.frequency}`,
        amount: r.amount,
      });
    }

    for (const v of vaults) {
      if (!matchesAmount(v.targetAmount, parsed.minAmount, parsed.maxAmount)) continue;
      if (!matchesTokens(`${v.title} ${v.note}`, parsed.textTokens)) continue;
      results.push({
        id: `vlt:${v.id}`,
        kind: 'vault',
        title: v.title,
        subtitle: `Savings Vault`,
        amount: v.currentAmount,
      });
    }

    for (const p of plans) {
      if (!matchesAmount(p.targetAmount, parsed.minAmount, parsed.maxAmount)) continue;
      if (!matchesTokens(`${p.title} ${p.note} ${p.categoryName}`, parsed.textTokens)) continue;
      results.push({
        id: `pln:${p.id}`,
        kind: 'plan',
        title: p.title,
        subtitle: `Future Plan · ${p.purchased ? 'Purchased' : p.priority}`,
        amount: p.targetAmount,
      });
    }

    for (const t of trips) {
      if (!matchesAmount(t.budget, parsed.minAmount, parsed.maxAmount)) continue;
      if (!matchesTokens(`${t.title} ${t.note}`, parsed.textTokens)) continue;
      results.push({
        id: `trp:${t.id}`,
        kind: 'trip',
        title: t.title,
        subtitle: `Trip Budget`,
        amount: t.budget,
      });
    }

    for (const rc of receipts) {
      if (!matchesAmount(rc.amount, parsed.minAmount, parsed.maxAmount)) continue;
      if (!matchesTokens(`${rc.title} ${rc.merchant} ${rc.note}`, parsed.textTokens)) continue;
      results.push({
        id: `rct:${rc.id}`,
        kind: 'receipt',
        title: rc.title,
        subtitle: `Receipt${rc.merchant ? ` · ${rc.merchant}` : ''}`,
        amount: rc.amount,
      });
    }
  }

  return results.slice(0, limit);
}
