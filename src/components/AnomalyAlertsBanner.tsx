import React, { useEffect, useMemo, useState } from 'react';
import { Copy, TrendingUp, Trash2, X } from 'lucide-react';
import {
  detectDuplicateExpenses,
  detectPriceHikes,
  readBillHistory,
  saveBillHistory,
  syncBillHistorySnapshot,
} from '../domain/anomalyDetector';
import { Expense, Reminder } from '../types/models';
import { formatRupees } from '../utils/formatters';

interface AnomalyAlertsBannerProps {
  expenses: readonly Expense[];
  reminders: readonly Reminder[];
  onDeleteExpense?: (id: string) => void;
  onOpenPlanner?: () => void;
}

export const AnomalyAlertsBanner: React.FC<AnomalyAlertsBannerProps> = ({
  expenses,
  reminders,
  onDeleteExpense,
  onOpenPlanner,
}) => {
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());
  const [billHistory, setBillHistory] = useState(() => readBillHistory());

  useEffect(() => {
    if (reminders.length === 0) return;
    const synced = syncBillHistorySnapshot(reminders, readBillHistory());
    saveBillHistory(synced);
    setBillHistory(synced);
  }, [reminders]);

  const duplicates = useMemo(
    () => detectDuplicateExpenses(expenses).filter((g) => !dismissed.has(g.key)),
    [expenses, dismissed]
  );

  const hikes = useMemo(
    () =>
      detectPriceHikes(reminders, billHistory).filter(
        (h) => !dismissed.has(`hike_${h.reminderId}`)
      ),
    [reminders, billHistory, dismissed]
  );

  if (duplicates.length === 0 && hikes.length === 0) return null;

  const dismiss = (key: string) => {
    setDismissed((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  };

  return (
    <div className="flex flex-col gap-2">
      {duplicates.slice(0, 2).map((dup) => (
        <div
          key={dup.key}
          role="status"
          className="glass-panel flex items-center justify-between gap-2.5 rounded-2xl border border-saffron/30 bg-saffron-container/50 px-3.5 py-2.5"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-saffron/18 text-saffron-dark dark:text-saffron-light"
              aria-hidden="true"
            >
              <Copy size={13} strokeWidth={2.2} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-text-primary">
                Possible duplicate ({dup.count}x)
              </p>
              <p className="privacy-amt truncate text-[11px] text-text-secondary tabular-nums">
                {dup.note} · {formatRupees(dup.amount)} logged within 24h
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {onDeleteExpense && dup.expenseIds.length >= 2 && (
              <button
                type="button"
                onClick={() => {
                  const extraId = dup.expenseIds[dup.expenseIds.length - 1];
                  onDeleteExpense(extraId);
                  dismiss(dup.key);
                }}
                title="Remove duplicate entry"
                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg bg-danger/10 px-2 text-[10px] font-bold text-danger hover:bg-danger/20"
              >
                <Trash2 size={11} />
                <span>Remove 1</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => dismiss(dup.key)}
              aria-label="Dismiss duplicate alert"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X size={12} />
            </button>
          </div>
        </div>
      ))}

      {hikes.slice(0, 2).map((h) => {
        const key = `hike_${h.reminderId}`;
        return (
          <div
            key={key}
            role="status"
            className="glass-panel flex items-center justify-between gap-2.5 rounded-2xl border border-danger/30 bg-danger-bg/55 px-3.5 py-2.5"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-danger/15 text-danger"
                aria-hidden="true"
              >
                <TrendingUp size={13} strokeWidth={2.2} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-text-primary">
                  Price hike: {h.title} (+{h.increasePct}%)
                </p>
                <p className="privacy-amt truncate text-[11px] text-text-secondary tabular-nums">
                  {formatRupees(h.previousAmount)} → {formatRupees(h.currentAmount)} (+
                  {formatRupees(h.increaseAmount)})
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {onOpenPlanner && (
                <button
                  type="button"
                  onClick={onOpenPlanner}
                  className="h-7 cursor-pointer rounded-lg bg-card-bg px-2 text-[10px] font-bold text-text-primary ring-1 ring-divider hover:bg-surface-variant"
                >
                  Review
                </button>
              )}
              <button
                type="button"
                onClick={() => dismiss(key)}
                aria-label={`Dismiss price hike alert for ${h.title}`}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X size={12} />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};
