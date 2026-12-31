import { Expense, PaymentMethod } from '../types/models';

export type ExpenseSortMode = 'newest' | 'highest' | 'lowest';
export type SmartFilterPreset = 'none' | 'gt1000' | 'gt2000' | 'thisWeek' | 'upi' | 'card';

export interface ExpenseFilterCriteria {
  query: string;
  category: string; // 'ALL' or categoryName
  method: PaymentMethod | 'ALL';
  preset: SmartFilterPreset;
  minAmount?: number;
  maxAmount?: number;
  sortMode: ExpenseSortMode;
  nowMs?: number;
}

export function getStartOfWeekMs(nowMs: number = Date.now()): number {
  const d = new Date(nowMs);
  const day = d.getDay(); // 0=Sun..6=Sat
  const diffToMon = (day + 6) % 7;
  d.setDate(d.getDate() - diffToMon);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function filterAndSortExpenses(
  expenses: readonly Expense[],
  criteria: ExpenseFilterCriteria
): Expense[] {
  const q = criteria.query.trim().toLowerCase();
  const weekStartMs = getStartOfWeekMs(criteria.nowMs);
  const minAmt =
    typeof criteria.minAmount === 'number' && Number.isFinite(criteria.minAmount) && criteria.minAmount > 0
      ? criteria.minAmount
      : null;
  const maxAmt =
    typeof criteria.maxAmount === 'number' && Number.isFinite(criteria.maxAmount) && criteria.maxAmount > 0
      ? criteria.maxAmount
      : null;

  const filtered = expenses.filter((exp) => {
    if (criteria.category !== 'ALL' && exp.categoryName !== criteria.category) {
      return false;
    }
    if (criteria.method !== 'ALL' && exp.paymentMethod !== criteria.method) {
      return false;
    }

    if (criteria.preset === 'gt1000' && exp.amount <= 1000) return false;
    if (criteria.preset === 'gt2000' && exp.amount <= 2000) return false;
    if (criteria.preset === 'thisWeek' && exp.date < weekStartMs) return false;
    if (criteria.preset === 'upi' && exp.paymentMethod !== 'UPI') return false;
    if (criteria.preset === 'card' && exp.paymentMethod !== 'CARD') return false;

    if (minAmt !== null && exp.amount < minAmt) return false;
    if (maxAmt !== null && exp.amount > maxAmt) return false;

    if (!q) return true;
    return (
      exp.categoryName.toLowerCase().includes(q) ||
      exp.note.toLowerCase().includes(q) ||
      exp.userName.toLowerCase().includes(q) ||
      (exp.paymentMethod?.toLowerCase().includes(q) ?? false) ||
      String(exp.amount).includes(q)
    );
  });

  if (criteria.sortMode === 'highest') {
    return [...filtered].sort((a, b) => b.amount - a.amount);
  }
  if (criteria.sortMode === 'lowest') {
    return [...filtered].sort((a, b) => a.amount - b.amount);
  }
  return [...filtered].sort((a, b) => b.date - a.date);
}
