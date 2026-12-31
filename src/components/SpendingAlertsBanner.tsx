import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { evaluateSpendingAlerts } from '../domain/alerts';
import {
  CategoryBudget,
  Expense,
  SpendingAlertRules,
} from '../types/models';
import { formatRupees, sanitizeNumericInput } from '../utils/formatters';
import { SmoothAccordion } from './SmoothAccordion';

interface SpendingAlertsBannerProps {
  rules: SpendingAlertRules;
  onSaveRules: (next: SpendingAlertRules) => void;
  budget: number;
  totalSpent: number;
  expenses: Expense[];
  categoryBudgets: CategoryBudget[];
}

export const SpendingAlertsBanner: React.FC<SpendingAlertsBannerProps> = ({
  rules,
  onSaveRules,
  budget,
  totalSpent,
  expenses,
  categoryBudgets,
}) => {
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => new Set());
  const [editing, setEditing] = useState(false);
  const [largeInput, setLargeInput] = useState(String(rules.largeExpenseThreshold));
  const [budgetPctInput, setBudgetPctInput] = useState(String(rules.monthlyBudgetWarnPct));
  const [catPctInput, setCatPctInput] = useState(String(rules.categoryWarnPct));

  const alerts = useMemo(
    () =>
      evaluateSpendingAlerts({
        rules,
        budget,
        totalSpent,
        expenses,
        categoryBudgets,
        formatAmount: formatRupees,
      }),
    [rules, budget, totalSpent, expenses, categoryBudgets]
  );

  const visibleAlerts = alerts.filter((a) => !dismissedIds.has(a.id));

  const openEditor = () => {
    setLargeInput(String(rules.largeExpenseThreshold));
    setBudgetPctInput(String(rules.monthlyBudgetWarnPct));
    setCatPctInput(String(rules.categoryWarnPct));
    setEditing((prev) => !prev);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveRules({
      largeExpenseThreshold: Number(largeInput) || 0,
      monthlyBudgetWarnPct: Number(budgetPctInput) || 0,
      categoryWarnPct: Number(catPctInput) || 0,
    });
    setDismissedIds(new Set());
    setEditing(false);
  };

  return (
    <div className="flex flex-col gap-2">
      {visibleAlerts.length === 0 && (
        <div className="flex justify-end px-0.5">
          <button
            type="button"
            onClick={openEditor}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-semibold text-text-secondary transition-colors hover:bg-surface-variant hover:text-text-primary"
          >
            <SlidersHorizontal size={12} />
            <span>Alert rules</span>
          </button>
        </div>
      )}
      {visibleAlerts.map((alert) => {
        const isDanger = alert.tone === 'danger';
        return (
          <div
            key={alert.id}
            role="status"
            className={`glass-panel flex items-start justify-between gap-3 rounded-2xl border px-3.5 py-2.5 ${
              isDanger
                ? 'border-danger/35 bg-danger-bg/65'
                : 'border-saffron/35 bg-saffron-container/65'
            }`}
          >
            <div className="flex min-w-0 items-start gap-2.5">
              <span
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                  isDanger
                    ? 'bg-danger/15 text-danger'
                    : 'bg-saffron/18 text-saffron-dark dark:text-saffron-light'
                }`}
                aria-hidden="true"
              >
                <AlertTriangle size={14} strokeWidth={2.3} />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-text-primary">
                  {alert.title}
                </p>
                <p className="privacy-amt text-[11px] text-text-secondary">
                  {alert.detail}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={openEditor}
                aria-label="Edit alert rules"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-text-secondary hover:bg-black/5 hover:text-text-primary dark:hover:bg-white/10"
              >
                <SlidersHorizontal size={12} />
              </button>
              <button
                type="button"
                onClick={() =>
                  setDismissedIds((prev) => {
                    const next = new Set(prev);
                    next.add(alert.id);
                    return next;
                  })
                }
                aria-label={`Dismiss ${alert.title}`}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-text-secondary hover:bg-black/5 hover:text-text-primary dark:hover:bg-white/10"
              >
                <X size={13} />
              </button>
            </div>
          </div>
        );
      })}

      <SmoothAccordion open={editing}>
        <form
          onSubmit={handleSave}
          className="glass-panel flex flex-col gap-3 rounded-2xl p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold text-text-primary">
                Custom Spending Alert Rules
              </h3>
              <p className="text-[11px] text-text-secondary">
                Set to 0 to disable an alert on this device.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditing(false)}
              aria-label="Close alert rules"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-text-secondary hover:bg-surface-variant"
            >
              <X size={13} />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-text-secondary">
                Large Expense (₹)
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={largeInput}
                onChange={(e) => setLargeInput(sanitizeNumericInput(e.target.value, { maxDigits: 7 }))}
                placeholder="5000"
                className="glass-input h-9 rounded-xl px-3 text-xs font-semibold tabular-nums text-text-primary outline-none focus:border-saffron"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-text-secondary">
                Monthly Budget (%)
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={budgetPctInput}
                onChange={(e) => setBudgetPctInput(sanitizeNumericInput(e.target.value, { maxDigits: 3 }))}
                placeholder="85"
                className="glass-input h-9 rounded-xl px-3 text-xs font-semibold tabular-nums text-text-primary outline-none focus:border-saffron"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-text-secondary">
                Category Cap (%)
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={catPctInput}
                onChange={(e) => setCatPctInput(sanitizeNumericInput(e.target.value, { maxDigits: 3 }))}
                placeholder="90"
                className="glass-input h-9 rounded-xl px-3 text-xs font-semibold tabular-nums text-text-primary outline-none focus:border-saffron"
              />
            </label>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-saffron px-3.5 text-xs font-bold text-white hover:bg-saffron-dark"
            >
              <Check size={13} />
              <span>Save Rules</span>
            </button>
          </div>
        </form>
      </SmoothAccordion>
    </div>
  );
};
