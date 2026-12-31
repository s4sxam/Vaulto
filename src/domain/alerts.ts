import { CategoryBudget, Expense, SpendingAlertRules } from '../types/models';
import { addAmounts } from './money';

export const DEFAULT_ALERT_RULES: SpendingAlertRules = {
  largeExpenseThreshold: 5000,
  monthlyBudgetWarnPct: 85,
  categoryWarnPct: 90,
};

export type SpendingAlertTone = 'warning' | 'danger';

export interface SpendingAlert {
  id: string;
  tone: SpendingAlertTone;
  title: string;
  detail: string;
}

export function sanitizeAlertRules(raw: unknown): SpendingAlertRules {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_ALERT_RULES };
  const rec = raw as Record<string, unknown>;
  const num = (v: unknown, fallback: number, min: number, max: number) => {
    if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
    if (v === 0) return 0;
    return Math.min(Math.max(Math.round(v), min), max);
  };
  return {
    largeExpenseThreshold: num(rec.largeExpenseThreshold, DEFAULT_ALERT_RULES.largeExpenseThreshold, 100, 1_000_000),
    monthlyBudgetWarnPct: num(rec.monthlyBudgetWarnPct, DEFAULT_ALERT_RULES.monthlyBudgetWarnPct, 50, 100),
    categoryWarnPct: num(rec.categoryWarnPct, DEFAULT_ALERT_RULES.categoryWarnPct, 50, 100),
  };
}

export function evaluateSpendingAlerts(input: {
  rules: SpendingAlertRules;
  budget: number;
  totalSpent: number;
  expenses: readonly Expense[];
  categoryBudgets: readonly CategoryBudget[];
  formatAmount: (n: number) => string;
}): SpendingAlert[] {
  const { rules, budget, totalSpent, expenses, categoryBudgets, formatAmount } = input;
  const alerts: SpendingAlert[] = [];

  if (budget > 0 && rules.monthlyBudgetWarnPct > 0) {
    const pct = (totalSpent / budget) * 100;
    if (pct >= 100) {
      alerts.push({
        id: 'monthly-exceeded',
        tone: 'danger',
        title: 'Monthly budget exceeded',
        detail: `${formatAmount(totalSpent)} spent against ${formatAmount(budget)} (${Math.round(pct)}%).`,
      });
    } else if (pct >= rules.monthlyBudgetWarnPct) {
      alerts.push({
        id: 'monthly-warn',
        tone: 'warning',
        title: `Budget reached ${Math.round(pct)}%`,
        detail: `${formatAmount(totalSpent)} used of ${formatAmount(budget)}.`,
      });
    }
  }

  if (rules.categoryWarnPct > 0 && categoryBudgets.length > 0) {
    const spentByCat = new Map<string, number>();
    for (const exp of expenses) {
      spentByCat.set(
        exp.categoryName,
        addAmounts(spentByCat.get(exp.categoryName) ?? 0, exp.amount)
      );
    }
    for (const cb of categoryBudgets) {
      if (cb.limit <= 0) continue;
      const used = spentByCat.get(cb.categoryName) ?? 0;
      const pct = (used / cb.limit) * 100;
      if (pct >= 100) {
        alerts.push({
          id: `cat-over-${cb.categoryName}`,
          tone: 'danger',
          title: `${cb.categoryName} cap exceeded`,
          detail: `${formatAmount(used)} of ${formatAmount(cb.limit)} (${Math.round(pct)}%).`,
        });
      } else if (pct >= rules.categoryWarnPct) {
        alerts.push({
          id: `cat-warn-${cb.categoryName}`,
          tone: 'warning',
          title: `${cb.categoryName} at ${Math.round(pct)}%`,
          detail: `${formatAmount(used)} of ${formatAmount(cb.limit)} cap.`,
        });
      }
    }
  }

  if (rules.largeExpenseThreshold > 0) {
    const large = expenses.filter((e) => e.amount >= rules.largeExpenseThreshold);
    if (large.length > 0) {
      const top = [...large].sort((a, b) => b.amount - a.amount)[0];
      alerts.push({
        id: `large-${top.id}`,
        tone: 'warning',
        title:
          large.length === 1
            ? `Large spend: ${formatAmount(top.amount)}`
            : `${large.length} expenses over ${formatAmount(rules.largeExpenseThreshold)}`,
        detail:
          large.length === 1
            ? `${top.categoryName}${top.note ? ` · ${top.note}` : ''}`
            : `Largest: ${top.categoryName} (${formatAmount(top.amount)})`,
      });
    }
  }

  return alerts;
}
