import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Loader2,
  Minus,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useVaulto } from '../context/VaultoContext';
import { budgetRepository } from '../data/budgetRepository';
import { Expense, SpaceType } from '../types/models';
import { formatMonthYear, formatRupees } from '../utils/formatters';

export const MonthComparisonCard: React.FC = () => {
  const {
    firebaseUser,
    family,
    activeSpace,
    month,
    year,
    expenses,
    totalSpent,
    darkMode,
  } = useVaulto();

  const [prevExpenses, setPrevExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(false);

  const prevDate = useMemo(() => new Date(year, month - 2, 1), [month, year]);
  const prevMonth = prevDate.getMonth() + 1;
  const prevYear = prevDate.getFullYear();
  const prevLabel = formatMonthYear(prevMonth, prevYear);
  const currLabel = formatMonthYear(month, year);

  const ownerOrFamilyId =
    activeSpace === SpaceType.FAMILY
      ? family?.id ?? ''
      : firebaseUser?.uid ?? '';

  useEffect(() => {
    let active = true;
    if (!ownerOrFamilyId) {
      setPrevExpenses([]);
      return;
    }
    setLoading(true);
    budgetRepository
      .fetchExpensesForMonth(activeSpace, ownerOrFamilyId, prevMonth, prevYear)
      .then((list) => {
        if (active) setPrevExpenses(list);
      })
      .catch(() => {
        if (active) setPrevExpenses([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeSpace, ownerOrFamilyId, prevMonth, prevYear]);

  const prevTotal = useMemo(
    () => prevExpenses.reduce((sum, e) => sum + e.amount, 0),
    [prevExpenses]
  );

  const delta = totalSpent - prevTotal;
  const deltaPct = prevTotal > 0 ? Math.round((delta / prevTotal) * 100) : null;

  const comparisonData = useMemo(() => {
    const map = new Map<string, { current: number; previous: number }>();
    for (const e of expenses) {
      const prev = map.get(e.categoryName) ?? { current: 0, previous: 0 };
      map.set(e.categoryName, { ...prev, current: prev.current + e.amount });
    }
    for (const e of prevExpenses) {
      const prev = map.get(e.categoryName) ?? { current: 0, previous: 0 };
      map.set(e.categoryName, { ...prev, previous: prev.previous + e.amount });
    }
    return Array.from(map.entries())
      .map(([name, vals]) => ({
        name: name.length > 10 ? `${name.slice(0, 9)}…` : name,
        fullName: name,
        [currLabel]: Math.round(vals.current),
        [prevLabel]: Math.round(vals.previous),
        sortVal: vals.current + vals.previous,
      }))
      .sort((a, b) => b.sortVal - a.sortVal)
      .slice(0, 5);
  }, [expenses, prevExpenses, currLabel, prevLabel]);

  const tickColor = darkMode ? '#A6AAC4' : '#5E607D';

  return (
    <section className="glass-panel flex flex-col gap-4 rounded-[24px] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-text-primary">
            Month-over-Month Comparison
          </h2>
          <p className="text-xs text-text-secondary">
            {currLabel} vs {prevLabel}
          </p>
        </div>

        {loading ? (
          <Loader2 size={16} className="animate-spin text-text-secondary" />
        ) : (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold tabular-nums ${
              delta > 0
                ? 'bg-danger-bg text-danger'
                : delta < 0
                  ? 'bg-deep-green-container text-deep-green'
                  : 'bg-surface-variant text-text-secondary'
            }`}
          >
            {delta > 0 ? (
              <ArrowUpRight size={13} aria-hidden="true" />
            ) : delta < 0 ? (
              <ArrowDownRight size={13} aria-hidden="true" />
            ) : (
              <Minus size={13} aria-hidden="true" />
            )}
            <span>
              {deltaPct !== null
                ? `${delta > 0 ? '+' : ''}${deltaPct}%`
                : delta > 0
                  ? `+${formatRupees(delta)}`
                  : 'No change'}
            </span>
          </span>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <div className="glass-panel-subtle rounded-xl p-3">
          <p className="text-[11px] font-medium text-text-secondary">{prevLabel}</p>
          <p className="mt-0.5 text-sm font-extrabold tabular-nums text-text-primary">
            {formatRupees(prevTotal)}
          </p>
        </div>
        <div className="glass-panel-subtle rounded-xl p-3">
          <p className="text-[11px] font-medium text-text-secondary">{currLabel}</p>
          <p className="mt-0.5 text-sm font-extrabold tabular-nums text-text-primary">
            {formatRupees(totalSpent)}
          </p>
        </div>
        <div className="glass-panel-subtle rounded-xl p-3">
          <p className="text-[11px] font-medium text-text-secondary">Difference</p>
          <p
            className={`mt-0.5 text-sm font-extrabold tabular-nums ${
              delta > 0
                ? 'text-danger'
                : delta < 0
                  ? 'text-deep-green'
                  : 'text-text-secondary'
            }`}
          >
            {delta > 0 ? '+' : delta < 0 ? '−' : ''}
            {formatRupees(Math.abs(delta))}
          </p>
        </div>
      </div>

      {!loading && comparisonData.length > 0 && (
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={comparisonData}
              margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
            >
              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: tickColor }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: tickColor }}
                tickFormatter={(v) =>
                  v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`
                }
              />
              <Tooltip
                formatter={(val) => formatRupees(Number(val ?? 0))}
                contentStyle={{
                  backgroundColor: 'rgba(20, 21, 39, 0.94)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '12px',
                  color: '#FFFFFF',
                  fontSize: '12px',
                }}
                itemStyle={{ fontWeight: 600 }}
              />
              <Legend wrapperStyle={{ fontSize: '11px', color: tickColor }} />
              <Bar
                dataKey={prevLabel}
                fill="#94A3B8"
                radius={[6, 6, 0, 0]}
                maxBarSize={22}
              />
              <Bar
                dataKey={currLabel}
                fill="#FF6B00"
                radius={[6, 6, 0, 0]}
                maxBarSize={22}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {!loading && prevTotal === 0 && (
        <p className="text-xs text-text-secondary">
          No expenses recorded in {prevLabel} yet. Once you track two months, your comparison trend appears here.
        </p>
      )}
    </section>
  );
};
