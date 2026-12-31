import React, { useMemo } from 'react';
import { Flame, Trophy } from 'lucide-react';
import { computeSpendStreak } from '../domain/insights';
import { Expense } from '../types/models';
import { formatRupees } from '../utils/formatters';
import { SparkleBurst } from './SparkleBurst';

interface StreakCardProps {
  expenses: Expense[];
  budget: number;
  month: number;
  year: number;
  compact?: boolean;
}

export const StreakCard: React.FC<StreakCardProps> = ({
  expenses,
  budget,
  month,
  year,
  compact = false,
}) => {
  const streak = useMemo(
    () => computeSpendStreak({ expenses, budget, month, year }),
    [expenses, budget, month, year]
  );

  const hitMilestone = streak.currentStreak >= 7;

  return (
    <section
      className={`glass-panel relative overflow-hidden rounded-[22px] ${
        compact ? 'p-4' : 'p-5'
      }`}
    >
      {hitMilestone && <SparkleBurst key={streak.currentStreak} triggerKey={1} />}
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={`flex shrink-0 items-center justify-center rounded-xl ${
              compact ? 'h-9 w-9' : 'h-10 w-10'
            } ${
              streak.currentStreak >= 7
                ? 'bg-deep-green/15 text-deep-green'
                : streak.currentStreak > 0
                ? 'bg-saffron-container text-saffron-dark dark:text-saffron-light'
                : 'bg-surface-variant text-text-secondary'
            }`}
            aria-hidden="true"
          >
            {streak.currentStreak >= 7 ? (
              <Trophy size={compact ? 17 : 19} strokeWidth={2.2} />
            ) : (
              <Flame size={compact ? 17 : 19} strokeWidth={2.2} />
            )}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="text-sm font-bold text-text-primary tabular-nums">
                {streak.currentStreak}-Day{' '}
                {streak.mode === 'allowance' ? 'Under-Budget Streak' : 'No-Spend Streak'}
              </p>
              {streak.currentStreak >= 7 && (
                <span className="rounded-md bg-deep-green/15 px-1.5 py-0.5 text-[10px] font-bold text-deep-green">
                  {streak.currentStreak >= 30
                    ? '30d Legend'
                    : streak.currentStreak >= 14
                    ? '14d Pro'
                    : '7d Streak'}
                </span>
              )}
            </div>
            <p className="text-[11px] font-medium text-text-secondary tabular-nums">
              {streak.mode === 'allowance'
                ? `≤ ${formatRupees(streak.dailyAllowance)}/day · ${streak.greenDays}/${streak.elapsedDays} days on track · Best ${streak.bestStreak}d`
                : `₹0 spend days · ${streak.greenDays}/${streak.elapsedDays} days · Best ${streak.bestStreak}d`}
            </p>
          </div>
        </div>

        <span className="shrink-0 text-right text-[11px] font-bold tabular-nums text-text-secondary">
          {streak.currentStreak}/{streak.nextMilestone}d
        </span>
      </div>

      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-divider">
        <div
          className={`h-full rounded-full transition-[width] duration-[520ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            hitMilestone
              ? 'bar-fill-glow bg-gradient-to-r from-[#1B8A4E] to-[#34D399]'
              : 'bg-gradient-to-r from-[#FF6B00] to-[#FBBF24]'
          }`}
          style={{ width: `${streak.milestonePct}%` }}
        />
      </div>
    </section>
  );
};
