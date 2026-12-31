import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  Copy,
  Flame,
  Printer,
  Share2,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  buildWrappedShareText,
  computeMonthlyWrapped,
} from '../domain/insights';
import { Expense } from '../types/models';
import { formatRupees } from '../utils/formatters';
import { AnimatedNumber } from './AnimatedNumber';

interface MonthlyWrappedCardProps {
  expenses: Expense[];
  budget: number;
  totalIncome: number;
  month: number;
  year: number;
  monthLabel: string;
  spaceLabel: string;
}

export const MonthlyWrappedCard: React.FC<MonthlyWrappedCardProps> = ({
  expenses,
  budget,
  totalIncome,
  month,
  year,
  monthLabel,
  spaceLabel,
}) => {
  const [copied, setCopied] = useState(false);

  const wrapped = useMemo(
    () =>
      computeMonthlyWrapped({
        expenses,
        budget,
        totalIncome,
        month,
        year,
      }),
    [expenses, budget, totalIncome, month, year]
  );

  const shareText = useMemo(
    () =>
      buildWrappedShareText(
        wrapped,
        `${spaceLabel} · ${monthLabel}`,
        formatRupees
      ),
    [wrapped, spaceLabel, monthLabel]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  if (expenses.length === 0) return null;

  return (
    <section className="glass-dark relative overflow-hidden rounded-[26px] p-5 text-white sm:p-6">
      <div className="bg-card-grid pointer-events-none absolute inset-0 opacity-50" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-14 h-52 w-52 rounded-full bg-saffron/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 -left-14 h-48 w-48 rounded-full bg-personal-purple/25 blur-3xl"
      />

      <div className="relative z-10 flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-saffron-light">
              <Sparkles size={13} />
              <span>Monthly Wrapped · {monthLabel}</span>
            </p>
            <h2 className="mt-1 text-xl font-extrabold tracking-tight sm:text-2xl">
              {spaceLabel} Snapshot
            </h2>
          </div>
          <div className="no-print flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="tactile-press inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl bg-white/12 px-2.5 text-xs font-semibold text-white ring-1 ring-white/15 hover:bg-white/20"
            >
              {copied ? <Check size={13} className="text-[#6ee7b7]" /> : <Copy size={13} />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="tactile-press inline-flex h-8 items-center gap-1.5 rounded-xl bg-deep-green px-2.5 text-xs font-bold text-white hover:bg-[#15703e]"
            >
              <Share2 size={13} />
              <span>Share</span>
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              aria-label="Print summary"
              title="Print / Save PDF"
              className="tactile-press flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-white/12 text-white ring-1 ring-white/15 hover:bg-white/20"
            >
              <Printer size={13} />
            </button>
          </div>
        </div>

        {/* Highlight metrics */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-2xl bg-white/10 p-3 ring-1 ring-white/10">
            <p className="text-[11px] font-medium text-white/65">Total Spent</p>
            <p className="privacy-amt mt-0.5 text-lg font-extrabold tabular-nums">
              <AnimatedNumber value={wrapped.totalSpent} />
            </p>
            <p className="text-[10px] text-white/55 tabular-nums">
              {wrapped.transactionCount} entries
            </p>
          </div>

          <div className="rounded-2xl bg-white/10 p-3 ring-1 ring-white/10">
            <p className="text-[11px] font-medium text-white/65">Top Category</p>
            <p className="mt-0.5 truncate text-base font-extrabold text-saffron-light">
              {wrapped.topCategory?.name || '—'}
            </p>
            <p className="privacy-amt text-[10px] text-white/65 tabular-nums">
              {wrapped.topCategory
                ? `${formatRupees(wrapped.topCategory.amount)} · ${wrapped.topCategory.sharePct}%`
                : 'No entries'}
            </p>
          </div>

          <div className="rounded-2xl bg-white/10 p-3 ring-1 ring-white/10">
            <p className="inline-flex items-center gap-1 text-[11px] font-medium text-white/65">
              <Calendar size={11} />
              <span>Biggest Day</span>
            </p>
            <p className="privacy-amt mt-0.5 text-base font-extrabold tabular-nums text-[#fda4af]">
              {wrapped.biggestDay ? formatRupees(wrapped.biggestDay.amount) : '—'}
            </p>
            <p className="text-[10px] text-white/65 tabular-nums">
              {wrapped.biggestDay
                ? `Day ${wrapped.biggestDay.day} · ${wrapped.biggestDay.count} items`
                : '—'}
            </p>
          </div>

          <div className="rounded-2xl bg-white/10 p-3 ring-1 ring-white/10">
            <p className="inline-flex items-center gap-1 text-[11px] font-medium text-white/65">
              <TrendingUp size={11} />
              <span>
                {wrapped.savingsRatePct !== null ? 'Savings Rate' : 'Budget Saved'}
              </span>
            </p>
            <p
              className={`mt-0.5 text-lg font-extrabold tabular-nums ${
                (wrapped.savingsRatePct ?? wrapped.budgetSavedPct ?? 0) >= 0
                  ? 'text-[#6ee7b7]'
                  : 'text-[#fda4af]'
              }`}
            >
              {wrapped.savingsRatePct !== null
                ? `${wrapped.savingsRatePct}%`
                : wrapped.budgetSavedPct !== null
                ? `${wrapped.budgetSavedPct}%`
                : '—'}
            </p>
            <p className="text-[10px] text-white/65 tabular-nums">
              Avg {formatRupees(wrapped.avgDailySpend)}/day
            </p>
          </div>
        </div>

        {/* Footer badges */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/12 pt-3 text-xs text-white/80 tabular-nums">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Flame size={14} className="text-saffron-light" />
            <span>
              Best streak: <strong className="text-white">{wrapped.bestStreak} days</strong>
            </span>
          </span>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="rounded-lg bg-white/10 px-2 py-0.5 font-semibold">
              {wrapped.noSpendDays} no-spend {wrapped.noSpendDays === 1 ? 'day' : 'days'}
            </span>
            {wrapped.topPaymentMethod && (
              <span className="rounded-lg bg-white/10 px-2 py-0.5 font-semibold">
                Mostly {wrapped.topPaymentMethod.method} ({wrapped.topPaymentMethod.sharePct}%)
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
