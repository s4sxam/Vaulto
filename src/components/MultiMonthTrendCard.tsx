import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, TrendingUp } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useVaulto } from '../context/VaultoContext';
import { budgetRepository } from '../data/budgetRepository';
import { financeRepository } from '../data/financeRepository';
import { Expense, Income, SpaceType } from '../types/models';
import { formatRupees } from '../utils/formatters';

const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function shortTick(val: number): string {
  if (val >= 100_000) return `₹${(val / 100_000).toFixed(1)}L`;
  if (val >= 1000) return `₹${Math.round(val / 1000)}k`;
  return `₹${val}`;
}

export const MultiMonthTrendCard: React.FC = () => {
  const { activeSpace, family, firebaseUser, month, year, darkMode } = useVaulto();
  const [range, setRange] = useState<6 | 12>(6);
  const [allExpenses, setAllExpenses] = useState<Expense[]>([]);
  const [allIncomes, setAllIncomes] = useState<Income[]>([]);
  const [loading, setLoading] = useState(false);

  const ownerOrFamilyId =
    activeSpace === SpaceType.FAMILY ? family?.id : firebaseUser?.uid;
  const uid = firebaseUser?.uid;

  useEffect(() => {
    if (!ownerOrFamilyId || !uid) return;
    let cancelled = false;
    setLoading(true);
    Promise.all([
      budgetRepository.fetchAllExpenses(activeSpace, ownerOrFamilyId),
      financeRepository.fetchAllIncomes(uid),
    ])
      .then(([exps, incs]) => {
        if (cancelled) return;
        setAllExpenses(exps);
        setAllIncomes(incs);
      })
      .catch(() => {
        if (!cancelled) {
          setAllExpenses([]);
          setAllIncomes([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeSpace, ownerOrFamilyId, uid]);

  const series = useMemo(() => {
    const expMap = new Map<string, number>();
    const incMap = new Map<string, number>();
    for (const e of allExpenses) {
      const k = `${e.year}-${e.month}`;
      expMap.set(k, (expMap.get(k) ?? 0) + e.amount);
    }
    for (const inc of allIncomes) {
      const k = `${inc.year}-${inc.month}`;
      incMap.set(k, (incMap.get(k) ?? 0) + inc.amount);
    }

    const rows: { label: string; spent: number; income: number; net: number }[] = [];
    for (let i = range - 1; i >= 0; i--) {
      const d = new Date(year, month - 1 - i, 1);
      const m = d.getMonth() + 1;
      const y = d.getFullYear();
      const k = `${y}-${m}`;
      const spent = Math.round(expMap.get(k) ?? 0);
      const income = Math.round(incMap.get(k) ?? 0);
      rows.push({
        label: range === 12 ? MONTH_SHORT[m - 1] : `${MONTH_SHORT[m - 1]} ${String(y).slice(2)}`,
        spent,
        income,
        net: income - spent,
      });
    }
    return rows;
  }, [allExpenses, allIncomes, range, month, year]);

  const totals = useMemo(() => {
    const spent = series.reduce((s, r) => s + r.spent, 0);
    const income = series.reduce((s, r) => s + r.income, 0);
    return {
      spent,
      income,
      avgSpent: series.length > 0 ? Math.round(spent / series.length) : 0,
      net: income - spent,
    };
  }, [series]);

  return (
    <section className="glass-panel flex flex-col gap-4 rounded-[24px] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp size={16} className="text-saffron" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-text-primary leading-tight">
              {range}-Month Cashflow Trend
            </h2>
            <p className="text-xs text-text-secondary">
              Spending vs. income across recent months
            </p>
          </div>
        </div>
        <div className="glass-panel-subtle relative grid min-w-[100px] grid-cols-2 rounded-xl p-1">
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-[#141527] shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.34,1.32,0.64,1)] dark:bg-saffron ${
              range === 12 ? 'translate-x-full' : 'translate-x-0'
            }`}
          />
          {([6, 12] as const).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRange(n)}
              className={`relative z-10 h-7 rounded-lg px-3 text-xs font-bold transition-colors duration-200 active:scale-[0.96] ${
                range === n
                  ? 'text-white'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {n}M
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex h-52 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-saffron" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2.5 text-xs">
            <div className="glass-panel-subtle rounded-xl p-3">
              <p className="text-text-secondary">Total Spent</p>
              <p className="privacy-amt mt-0.5 text-sm font-extrabold tabular-nums text-danger">
                {formatRupees(totals.spent)}
              </p>
            </div>
            <div className="glass-panel-subtle rounded-xl p-3">
              <p className="text-text-secondary">Avg / Month</p>
              <p className="privacy-amt mt-0.5 text-sm font-extrabold tabular-nums text-text-primary">
                {formatRupees(totals.avgSpent)}
              </p>
            </div>
            <div className="glass-panel-subtle rounded-xl p-3">
              <p className="text-text-secondary">Net Flow</p>
              <p
                className={`privacy-amt mt-0.5 text-sm font-extrabold tabular-nums ${
                  totals.net >= 0 ? 'text-deep-green' : 'text-danger'
                }`}
              >
                {totals.net < 0
                  ? `-${formatRupees(-totals.net)}`
                  : formatRupees(totals.net)}
              </p>
            </div>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke={darkMode ? 'rgba(255,255,255,0.08)' : 'rgba(20,21,39,0.08)'}
                />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: darkMode ? '#A6AAC4' : '#6B6B8A' }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  width={48}
                  tickFormatter={shortTick}
                  tick={{ fontSize: 10, fill: darkMode ? '#A6AAC4' : '#6B6B8A' }}
                />
                <Tooltip
                  formatter={(val, name) => [
                    formatRupees(Number(val ?? 0)),
                    name === 'income' ? 'Income' : 'Spent',
                  ]}
                  contentStyle={{
                    backgroundColor: 'rgba(20, 21, 39, 0.94)',
                    border: 'none',
                    borderRadius: 12,
                    color: '#fff',
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="income"
                  name="Income"
                  fill="#1B8A4E"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={24}
                />
                <Bar
                  dataKey="spent"
                  name="Spent"
                  fill="#FF6B00"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={24}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </section>
  );
};
