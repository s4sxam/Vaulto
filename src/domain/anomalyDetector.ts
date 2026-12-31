import { Expense, Reminder } from '../types/models';
import { roundAmount, subtractAmounts } from './money';

export interface DuplicateGroup {
  key: string;
  amount: number;
  categoryName: string;
  note: string;
  count: number;
  expenseIds: string[];
  latestDateMs: number;
}

export interface PriceHikeAlert {
  reminderId: string;
  title: string;
  previousAmount: number;
  currentAmount: number;
  increaseAmount: number;
  increasePct: number;
}

const BILL_HISTORY_KEY = 'vaulto_bill_history_v1';
const DAY_MS = 86_400_000;

/**
 * Flags likely double-logged expenses: identical amount + category within 24 hours.
 */
export function detectDuplicateExpenses(
  expenses: readonly Expense[],
  windowMs: number = DAY_MS
): DuplicateGroup[] {
  const sorted = [...expenses].sort((a, b) => a.date - b.date);
  const visited = new Set<string>();
  const groups: DuplicateGroup[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const base = sorted[i];
    if (visited.has(base.id) || base.amount <= 0) continue;

    // Ignore explicit multi-category split lines tagged [Split]
    if (/^\[split\]/i.test(base.note.trim())) continue;

    const cluster: Expense[] = [base];
    for (let j = i + 1; j < sorted.length; j++) {
      const candidate = sorted[j];
      if (candidate.date - base.date > windowMs) break;
      if (visited.has(candidate.id)) continue;
      if (/^\[split\]/i.test(candidate.note.trim())) continue;

      const sameAmount = Math.abs(candidate.amount - base.amount) < 0.01;
      const sameCategory =
        candidate.categoryName.toLowerCase() === base.categoryName.toLowerCase();
      if (sameAmount && sameCategory) {
        cluster.push(candidate);
      }
    }

    if (cluster.length >= 2) {
      cluster.forEach((e) => visited.add(e.id));
      groups.push({
        key: `dup_${base.id}`,
        amount: roundAmount(base.amount),
        categoryName: base.categoryName,
        note: base.note || base.categoryName,
        count: cluster.length,
        expenseIds: cluster.map((e) => e.id),
        latestDateMs: cluster[cluster.length - 1].date,
      });
    }
  }

  return groups.sort((a, b) => b.latestDateMs - a.latestDateMs);
}

export interface BillHistoryEntry {
  previousAmount: number;
  lastSeenAmount: number;
  updatedAt: number;
}

export function detectPriceHikes(
  reminders: readonly Reminder[],
  history: Record<string, BillHistoryEntry>
): PriceHikeAlert[] {
  const alerts: PriceHikeAlert[] = [];
  for (const r of reminders) {
    if (r.frequency === 'ONCE') continue;
    const entry = history[r.id];
    if (!entry) continue;
    // Compare current amount against the prior recorded amount when it actually increased
    const baseline =
      r.amount > entry.lastSeenAmount ? entry.lastSeenAmount : entry.previousAmount;
    if (baseline > 0 && r.amount > baseline + 0.01) {
      const increaseAmount = subtractAmounts(r.amount, baseline);
      const increasePct = Math.round((increaseAmount / baseline) * 100);
      if (increasePct >= 1) {
        alerts.push({
          reminderId: r.id,
          title: r.title,
          previousAmount: baseline,
          currentAmount: r.amount,
          increaseAmount,
          increasePct,
        });
      }
    }
  }
  return alerts.sort((a, b) => b.increaseAmount - a.increaseAmount);
}

export function syncBillHistorySnapshot(
  reminders: readonly Reminder[],
  existing: Record<string, BillHistoryEntry>,
  nowMs: number = Date.now()
): Record<string, BillHistoryEntry> {
  const next: Record<string, BillHistoryEntry> = { ...existing };
  for (const r of reminders) {
    if (r.frequency === 'ONCE') continue;
    const prev = existing[r.id];
    if (!prev) {
      next[r.id] = {
        previousAmount: r.amount,
        lastSeenAmount: r.amount,
        updatedAt: nowMs,
      };
    } else if (Math.abs(prev.lastSeenAmount - r.amount) >= 0.01) {
      next[r.id] = {
        previousAmount: prev.lastSeenAmount,
        lastSeenAmount: r.amount,
        updatedAt: nowMs,
      };
    }
  }
  return next;
}

export function readBillHistory(): Record<string, BillHistoryEntry> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(BILL_HISTORY_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, BillHistoryEntry>) : {};
  } catch {
    return {};
  }
}

export function saveBillHistory(history: Record<string, BillHistoryEntry>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BILL_HISTORY_KEY, JSON.stringify(history));
  } catch {
    // Ignore quota errors
  }
}
