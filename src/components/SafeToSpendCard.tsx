import React, { useMemo } from 'react';
import { CalendarClock, ChevronRight, ShieldCheck, AlertTriangle } from 'lucide-react';
import { computeCashflowForecast } from '../domain/cashflowForecast';
import { Reminder } from '../types/models';
import { formatRupees } from '../utils/formatters';
import { AnimatedNumber } from './AnimatedNumber';

interface SafeToSpendCardProps {
  effectiveBudget: number;
  remainingBudget: number;
  reminders: readonly Reminder[];
  month: number;
  year: number;
  onOpenPlanner: () => void;
}

export const SafeToSpendCard: React.FC<SafeToSpendCardProps> = ({
  effectiveBudget,
  remainingBudget,
  reminders,
  month,
  year,
  onOpenPlanner,
}) => {
  const forecast = useMemo(
    () =>
      computeCashflowForecast({
        effectiveBudget,
        remainingBudget,
        reminders,
        month,
        year,
      }),
    [effectiveBudget, remainingBudget, reminders, month, year]
  );

  if (forecast.status === 'no_budget') return null;

  const isShortfall = forecast.status === 'shortfall';
  const isTight = forecast.status === 'tight';

  return (
    <button
      type="button"
      onClick={onOpenPlanner}
      className={`glass-panel card-lift group flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-[border-color,background-color,transform] duration-[240ms] ease-[cubic-bezier(0.34,1.56,0.64,1)] active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron ${
        isShortfall
          ? 'border-danger/35 bg-danger-bg/50'
          : isTight
          ? 'border-saffron/35 bg-saffron-container/45'
          : 'border-deep-green/25 bg-deep-green/5'
      }`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
            isShortfall
              ? 'bg-danger/15 text-danger'
              : isTight
              ? 'bg-saffron/18 text-saffron-dark dark:text-saffron-light'
              : 'bg-deep-green/15 text-deep-green'
          }`}
          aria-hidden="true"
        >
          {isShortfall ? (
            <AlertTriangle size={17} strokeWidth={2.2} />
          ) : forecast.upcomingBillCount > 0 ? (
            <CalendarClock size={17} strokeWidth={2.2} />
          ) : (
            <ShieldCheck size={17} strokeWidth={2.2} />
          )}
        </span>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold tracking-wide text-text-secondary uppercase">
              Safe to Spend Today
            </span>
            {forecast.upcomingBillCount > 0 && (
              <span className="rounded-md bg-black/5 px-1.5 py-0.5 text-[10px] font-semibold text-text-secondary dark:bg-white/10">
                {forecast.upcomingBillCount}{' '}
                {forecast.upcomingBillCount === 1 ? 'bill' : 'bills'} reserved
              </span>
            )}
          </div>
          <p className="privacy-amt mt-0.5 truncate text-[11px] text-text-secondary tabular-nums">
            {isShortfall ? (
              <>
                Upcoming bills exceed budget by{' '}
                <strong className="text-danger">
                  {formatRupees(Math.abs(forecast.trueSpendablePool))}
                </strong>
              </>
            ) : forecast.upcomingBillCount > 0 ? (
              <>
                {formatRupees(forecast.trueSpendablePool)} free after{' '}
                {formatRupees(forecast.upcomingBillsTotal)} bills · {forecast.daysRemaining}d left
              </>
            ) : (
              <>
                {formatRupees(forecast.trueSpendablePool)} left · no unpaid bills due ·{' '}
                {forecast.daysRemaining}d left
              </>
            )}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <div className="text-right">
          <p
            className={`privacy-amt text-base font-extrabold tabular-nums leading-tight ${
              isShortfall
                ? 'text-danger'
                : isTight
                ? 'text-saffron-dark dark:text-saffron-light'
                : 'text-deep-green'
            }`}
          >
            <AnimatedNumber
              value={forecast.safeToSpendPerDay}
              formatter={(v) => formatRupees(Math.round(v))}
            />
          </p>
          <p className="text-[10px] font-semibold text-text-secondary">/ day</p>
        </div>
        <ChevronRight
          size={15}
          className="text-text-secondary/60 transition-transform group-hover:translate-x-0.5"
        />
      </div>
    </button>
  );
};
