import React from 'react';
import { AlertCircle, CheckCircle2, TrendingUp } from 'lucide-react';
import { Expense } from '../types/models';
import { formatRupees, getDaysInMonth, isCurrentRealMonth } from '../utils/formatters';

interface BudgetPaceBannerProps {
  budget: number;
  spent: number;
  expenses: Expense[];
  month: number;
  year: number;
}

export const BudgetPaceBanner: React.FC<BudgetPaceBannerProps> = ({
  budget,
  spent,
  expenses,
  month,
  year,
}) => {
  if (budget <= 0 && expenses.length === 0) return null;

  const daysInMonth = getDaysInMonth(month, year);
  const currentMonth = isCurrentRealMonth(month, year);
  const today = new Date().getDate();
  const daysLeft = currentMonth ? Math.max(daysInMonth - today + 1, 1) : 0;
  const remaining = budget - spent;
  const safeDaily = remaining > 0 && daysLeft > 0 ? remaining / daysLeft : 0;
  const largest = expenses.reduce((max, e) => (e.amount > max ? e.amount : max), 0);

  let status: { label: string; colorClass: string; bgClass: string; Icon: typeof CheckCircle2 };
  if (budget <= 0) {
    status = {
      label: 'Tracking',
      colorClass: 'text-family-blue',
      bgClass: 'bg-family-blue/10',
      Icon: TrendingUp,
    };
  } else if (remaining < 0) {
    status = {
      label: 'Over Budget',
      colorClass: 'text-danger',
      bgClass: 'bg-danger-bg',
      Icon: AlertCircle,
    };
  } else if (currentMonth && spent / budget > today / daysInMonth + 0.12) {
    status = {
      label: 'High Pace',
      colorClass: 'text-saffron-dark',
      bgClass: 'bg-saffron-container',
      Icon: AlertCircle,
    };
  } else {
    status = {
      label: 'On Track',
      colorClass: 'text-deep-green',
      bgClass: 'bg-deep-green-container/60',
      Icon: CheckCircle2,
    };
  }

  return (
    <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs">
      <div className="flex items-center gap-2.5">
        <span
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-bold ${status.bgClass} ${status.colorClass}`}
        >
          <status.Icon size={13} strokeWidth={2.3} aria-hidden="true" />
          <span>{status.label}</span>
        </span>
        {budget > 0 && currentMonth && remaining > 0 && (
          <span className="text-text-secondary tabular-nums">
            Safe spend:{' '}
            <strong className="font-bold text-text-primary">
              {formatRupees(safeDaily)}/day
            </strong>{' '}
            ({daysLeft} {daysLeft === 1 ? 'day' : 'days'} left)
          </span>
        )}
        {budget > 0 && remaining < 0 && (
          <span className="text-text-secondary tabular-nums">
            Exceeded by{' '}
            <strong className="font-bold text-danger">
              {formatRupees(-remaining)}
            </strong>
          </span>
        )}
        {budget <= 0 && expenses.length > 0 && (
          <span className="text-text-secondary">
            Set a budget in Settings to unlock safe daily allowance.
          </span>
        )}
      </div>

      {largest > 0 && (
        <span className="text-text-secondary tabular-nums whitespace-nowrap">
          Largest entry:{' '}
          <strong className="font-bold text-text-primary">
            {formatRupees(largest)}
          </strong>
        </span>
      )}
    </div>
  );
};
