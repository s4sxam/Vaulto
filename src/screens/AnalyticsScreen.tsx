import React, { Suspense, lazy, useMemo } from 'react';
import { ArrowLeft, BarChart3, ChevronRight, CreditCard, Download, Printer } from 'lucide-react';
import { CalendarHeatmapCard } from '../components/CalendarHeatmapCard';
import { CategoryBudgetsCard } from '../components/CategoryBudgetsCard';
import { CategoryIconBox } from '../components/CategoryIcon';
import { FamilyMemberSpendCard } from '../components/FamilyMemberSpendCard';
import { MonthComparisonCard } from '../components/MonthComparisonCard';
import { MonthlyWrappedCard } from '../components/MonthlyWrappedCard';
import { SpaceMonthControls } from '../components/SpaceMonthControls';
import { StreakCard } from '../components/StreakCard';
import { useVaulto } from '../context/VaultoContext';
import { SpaceType } from '../types/models';
import { BAR_COLORS, PAYMENT_METHODS } from '../utils/constants';
import { downloadExpensesCsv } from '../utils/export';
import { addAmounts } from '../domain/money';
import {
  formatMonthYear,
  formatRupees,
  getDaysInMonth,
  isCurrentRealMonth,
} from '../utils/formatters';
import { printMonthlyStatement } from '../utils/printStatement';

const MultiMonthTrendCard = lazy(() =>
  import('../components/MultiMonthTrendCard').then((m) => ({
    default: m.MultiMonthTrendCard,
  }))
);
const CategoryDonutChart = lazy(() =>
  import('../components/CategoryDonutChart').then((m) => ({
    default: m.CategoryDonutChart,
  }))
);
const SpendingTrendCharts = lazy(() =>
  import('../components/SpendingTrendCharts').then((m) => ({
    default: m.SpendingTrendCharts,
  }))
);
const WeekdaySpendingChart = lazy(() =>
  import('../components/AnalyticsExtraCharts').then((m) => ({
    default: m.WeekdaySpendingChart,
  }))
);
const CategoryRadialChart = lazy(() =>
  import('../components/AnalyticsExtraCharts').then((m) => ({
    default: m.CategoryRadialChart,
  }))
);

const ChartSkeleton: React.FC<{ height?: string }> = ({ height = 'h-64' }) => (
  <div className={`glass-panel ${height} w-full animate-pulse rounded-[24px] p-5`} />
);

interface AnalyticsScreenProps {
  onBack: () => void;
  onAddExpenseOnDate?: (dateStr: string) => void;
}

export const AnalyticsScreen: React.FC<AnalyticsScreenProps> = ({
  onBack,
  onAddExpenseOnDate,
}) => {
  const {
    expenses,
    totalSpent,
    totalIncome,
    effectiveBudget,
    currentBudget,
    remaining,
    activeSpace,
    family,
    profile,
    month,
    year,
    splits,
    setPendingCategoryFilter,
  } = useVaulto();

  const byCategory = useMemo(() => {
    const totals = new Map<string, { amount: number; iconKey: string }>();
    for (const e of expenses) {
      const prev = totals.get(e.categoryName);
      totals.set(e.categoryName, {
        amount: addAmounts(prev?.amount ?? 0, e.amount),
        iconKey: prev?.iconKey ?? e.categoryEmoji,
      });
    }
    return Array.from(totals.entries())
      .map(([name, info]) => ({
        name,
        amount: info.amount,
        iconKey: info.iconKey,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [expenses]);

  const byDay = useMemo(() => {
    const map = new Map<number, number>();
    for (const e of expenses) {
      const day = new Date(e.date).getDate();
      map.set(day, addAmounts(map.get(day) ?? 0, e.amount));
    }
    return map;
  }, [expenses]);

  const byPaymentMethod = useMemo(() => {
    const totals = new Map<string, { amount: number; count: number }>();
    for (const e of expenses) {
      const method = e.paymentMethod || 'Unspecified';
      const prev = totals.get(method);
      totals.set(method, {
        amount: addAmounts(prev?.amount ?? 0, e.amount),
        count: (prev?.count ?? 0) + 1,
      });
    }
    return Array.from(totals.entries())
      .map(([id, info]) => {
        const meta = PAYMENT_METHODS.find((m) => m.id === id);
        return {
          id,
          label: meta?.label || id,
          color: meta?.color || '#64748B',
          amount: info.amount,
          count: info.count,
        };
      })
      .sort((a, b) => b.amount - a.amount);
  }, [expenses]);

  const daysInMonth = getDaysInMonth(month, year);
  const lastDay = isCurrentRealMonth(month, year)
    ? new Date().getDate()
    : daysInMonth;

  const monthLabel = formatMonthYear(month, year);
  const projectedMonthSpend = useMemo(() => {
    if (totalSpent <= 0 || lastDay <= 0) return 0;
    return Math.round((totalSpent / lastDay) * daysInMonth);
  }, [totalSpent, lastDay, daysInMonth]);

  return (
    <div className="animate-page-in min-h-screen pb-28">
      <header className="glass-bar sticky top-0 z-20 border-b">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-text-primary transition-colors hover:bg-white/60 focus-visible:outline-2 focus-visible:outline-saffron sm:hidden"
            >
              <ArrowLeft className="h-4.5 w-4.5" />
            </button>
            <div>
              <h1 className="text-lg font-bold text-text-primary leading-tight">
                Analytics
              </h1>
              <p className="text-xs font-medium text-text-secondary">
                {activeSpace === SpaceType.FAMILY
                  ? family?.name || 'Family'
                  : profile?.name || 'Personal'}{' '}
                · {monthLabel}
              </p>
            </div>
          </div>
          {expenses.length > 0 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  printMonthlyStatement({
                    spaceLabel:
                      activeSpace === SpaceType.FAMILY
                        ? family?.name || 'Family'
                        : profile?.name || 'Personal',
                    monthLabel,
                    budget: effectiveBudget,
                    totalSpent,
                    totalIncome,
                    remaining,
                    expenses,
                    splits,
                  })
                }
                aria-label="Print or save PDF statement"
                title="Print / Save PDF statement"
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-divider bg-card-bg px-3 text-xs font-bold text-text-primary transition-colors hover:bg-surface-variant whitespace-nowrap"
              >
                <Printer size={14} />
                <span className="hidden sm:inline">PDF Statement</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadExpensesCsv({
                    expenses,
                    spaceType: activeSpace,
                    spaceLabel:
                      activeSpace === SpaceType.FAMILY
                        ? family?.name || 'Family'
                        : profile?.name || 'Personal',
                    month,
                    year,
                  })
                }
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-divider bg-card-bg px-3 text-xs font-bold text-text-primary transition-colors hover:bg-surface-variant whitespace-nowrap"
              >
                <Download size={14} />
                <span className="hidden sm:inline">Export CSV</span>
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 pt-5 sm:px-6">
        <SpaceMonthControls />

        {/* Summary strip */}
        <section className="glass-panel animate-rise-in grid grid-cols-2 gap-3 rounded-[24px] p-5 sm:grid-cols-4">
          <SummaryCol
            label="Budget"
            value={formatRupees(currentBudget)}
            colorClass="text-saffron"
          />
          <SummaryCol
            label="Spent"
            value={formatRupees(totalSpent)}
            colorClass="text-danger"
          />
          <SummaryCol
            label="Remaining"
            value={formatRupees(remaining)}
            colorClass={remaining >= 0 ? 'text-deep-green' : 'text-danger'}
          />
          <SummaryCol
            label="Projected"
            value={formatRupees(projectedMonthSpend)}
            colorClass={
              currentBudget > 0 && projectedMonthSpend > currentBudget
                ? 'text-danger'
                : 'text-text-primary'
            }
          />
        </section>

        {byCategory.length === 0 ? (
          <div className="glass-panel flex flex-col items-center justify-center rounded-[24px] py-16 text-center">
            <span
              className="flex h-12 w-12 items-center justify-center rounded-2xl bg-saffron-container text-saffron"
              aria-hidden="true"
            >
              <BarChart3 size={24} strokeWidth={2} />
            </span>
            <p className="mt-3 text-base font-bold text-text-primary">
              No analytics data yet
            </p>
            <p className="mt-1 text-sm text-text-secondary">
              Add an expense to unlock spending charts and pace insights.
            </p>
          </div>
        ) : (
          <>
            {/* Monthly Wrapped / Insights Snapshot */}
            <MonthlyWrappedCard
              expenses={expenses}
              budget={effectiveBudget}
              totalIncome={totalIncome}
              month={month}
              year={year}
              monthLabel={monthLabel}
              spaceLabel={
                activeSpace === SpaceType.FAMILY
                  ? family?.name || 'Family'
                  : profile?.name || 'Personal'
              }
            />

            {/* No-Spend / Under-Budget Streak */}
            <StreakCard
              expenses={expenses}
              budget={effectiveBudget}
              month={month}
              year={year}
            />

            {/* Interactive Calendar Spending Heatmap */}
            <CalendarHeatmapCard
              expenses={expenses}
              budget={effectiveBudget}
              month={month}
              year={year}
              onAddOnDate={(dateStr) => onAddExpenseOnDate?.(dateStr)}
            />

            {/* Month-over-Month Comparison */}
            <MonthComparisonCard />

            {/* Multi-Month Cashflow Trend (6M / 12M) */}
            <Suspense fallback={<ChartSkeleton height="h-56" />}>
              <MultiMonthTrendCard />
            </Suspense>

            {/* Interactive charts grid */}
            <Suspense
              fallback={
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <ChartSkeleton />
                  <ChartSkeleton />
                </div>
              }
            >
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <CategoryDonutChart data={byCategory} totalSpent={totalSpent} />
                <SpendingTrendCharts
                  byDay={byDay}
                  lastDay={lastDay}
                  budget={currentBudget}
                  monthLabel={monthLabel}
                />
              </div>
            </Suspense>

            {/* Additional interactive charts grid */}
            <Suspense
              fallback={
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <ChartSkeleton />
                  <ChartSkeleton />
                </div>
              }
            >
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <WeekdaySpendingChart expenses={expenses} />
                <CategoryRadialChart data={byCategory} totalSpent={totalSpent} />
              </div>
            </Suspense>

            {/* Category Budgets & Alerts */}
            <CategoryBudgetsCard />

            {/* Category breakdown */}
            <section className="glass-panel flex flex-col gap-3.5 rounded-[24px] p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-text-primary">
                  Spending by Category
                </h2>
                <span className="text-[11px] font-medium text-text-secondary">
                  Tap a category to filter
                </span>
              </div>

              {totalSpent > 0 && (
                <div className="flex h-3.5 w-full overflow-hidden rounded-full">
                  {byCategory.map((item, i) => (
                    <div
                      key={item.name}
                      style={{
                        width: `${(item.amount / totalSpent) * 100}%`,
                        backgroundColor: BAR_COLORS[i % BAR_COLORS.length],
                      }}
                      title={`${item.name}: ${formatRupees(item.amount)}`}
                    />
                  ))}
                </div>
              )}

              <div className="flex flex-col gap-2 pt-1">
                {byCategory.map((item, i) => {
                  const color = BAR_COLORS[i % BAR_COLORS.length];
                  return (
                    <BreakdownRow
                      key={item.name}
                      icon={
                        <CategoryIconBox
                          iconKey={item.iconKey}
                          name={item.name}
                          size="sm"
                          colorHex={color}
                        />
                      }
                      name={item.name}
                      amount={item.amount}
                      percent={
                        totalSpent > 0
                          ? Math.round((item.amount / totalSpent) * 100)
                          : 0
                      }
                      total={totalSpent}
                      color={color}
                      onClick={() => {
                        setPendingCategoryFilter(item.name);
                        onBack();
                      }}
                    />
                  );
                })}
              </div>
            </section>

            {/* Payment method breakdown */}
            {byPaymentMethod.length > 0 && (
              <section className="glass-panel flex flex-col gap-3.5 rounded-[24px] p-5">
                <div className="flex items-center gap-2">
                  <CreditCard size={16} className="text-family-blue" aria-hidden="true" />
                  <h2 className="text-base font-bold text-text-primary">
                    Spending by Payment Method
                  </h2>
                </div>

                {totalSpent > 0 && (
                  <div className="flex h-3 w-full overflow-hidden rounded-full">
                    {byPaymentMethod.map((item) => (
                      <div
                        key={item.id}
                        style={{
                          width: `${(item.amount / totalSpent) * 100}%`,
                          backgroundColor: item.color,
                        }}
                        title={`${item.label}: ${formatRupees(item.amount)}`}
                      />
                    ))}
                  </div>
                )}

                <div className="flex flex-col gap-3 pt-1">
                  {byPaymentMethod.map((item) => (
                    <BreakdownRow
                      key={item.id}
                      icon={
                        <span
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[10px] font-extrabold text-white"
                          style={{ backgroundColor: item.color }}
                          aria-hidden="true"
                        >
                          {item.label.slice(0, 3).toUpperCase()}
                        </span>
                      }
                      name={`${item.label} (${item.count})`}
                      amount={item.amount}
                      percent={
                        totalSpent > 0
                          ? Math.round((item.amount / totalSpent) * 100)
                          : 0
                      }
                      total={totalSpent}
                      color={item.color}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Member breakdown (family space) */}
            {activeSpace === SpaceType.FAMILY && family && (
              <FamilyMemberSpendCard
                expenses={expenses}
                family={family}
                title="Spending by Member"
                subtitle={`${family.name} · ${monthLabel}`}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
};

interface SummaryColProps {
  label: string;
  value: string;
  colorClass: string;
}

const SummaryCol: React.FC<SummaryColProps> = ({ label, value, colorClass }) => (
  <div className="flex flex-col items-start sm:items-center sm:text-center">
    <span className="text-xs font-medium text-text-secondary">{label}</span>
    <span
      className={`privacy-amt mt-0.5 text-lg font-extrabold tabular-nums ${colorClass}`}
    >
      {value}
    </span>
  </div>
);

interface BreakdownRowProps {
  icon: React.ReactNode;
  name: string;
  amount: number;
  percent: number;
  total: number;
  color: string;
  onClick?: () => void;
}

const BreakdownRow: React.FC<BreakdownRowProps> = ({
  icon,
  name,
  amount,
  percent,
  total,
  color,
  onClick,
}) => {
  const widthPct = total > 0 ? Math.min((amount / total) * 100, 100) : 0;
  const inner = (
    <>
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          {icon}
          <span className="truncate text-sm font-medium text-text-primary">
            {name}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-2 tabular-nums">
          <span className="text-xs font-semibold text-text-secondary">
            {percent}%
          </span>
          <span className="privacy-amt text-sm font-bold text-text-primary">
            {formatRupees(amount)}
          </span>
          {onClick && (
            <ChevronRight
              size={14}
              className="text-text-secondary/60 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          )}
        </div>
      </div>
      <div
        className="h-1.5 w-full overflow-hidden rounded-full"
        style={{ backgroundColor: `${color}20` }}
      >
        <div
          className="h-full rounded-full transition-all duration-500 ease-out"
          style={{ width: `${widthPct}%`, backgroundColor: color }}
        />
      </div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="group flex w-full flex-col gap-1.5 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-surface-variant/70 focus-visible:outline-2 focus-visible:outline-saffron"
      >
        {inner}
      </button>
    );
  }

  return <div className="flex flex-col gap-1.5">{inner}</div>;
};
