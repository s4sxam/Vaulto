import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Expense } from '../types/models';
import { BAR_COLORS } from '../utils/constants';
import { formatRupees } from '../utils/formatters';
import { CategorySlice } from './CategoryDonutChart';

interface WeekdaySpendingChartProps {
  expenses: Expense[];
}

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const WeekdaySpendingChart: React.FC<WeekdaySpendingChartProps> = ({
  expenses,
}) => {
  const { rows, peakDay, peakAmount } = useMemo(() => {
    const sums = [0, 0, 0, 0, 0, 0, 0]; // Mon..Sun
    const counts = [0, 0, 0, 0, 0, 0, 0];
    for (const e of expenses) {
      const jsDay = new Date(e.date).getDay(); // 0=Sun..6=Sat
      const idx = jsDay === 0 ? 6 : jsDay - 1;
      sums[idx] += e.amount;
      counts[idx] += 1;
    }
    let bestIdx = 0;
    for (let i = 1; i < 7; i += 1) {
      if (sums[i] > sums[bestIdx]) bestIdx = i;
    }
    const data = DAY_LABELS.map((day, i) => ({
      day,
      amount: Math.round(sums[i]),
      count: counts[i],
      isPeak: sums[i] > 0 && i === bestIdx,
    }));
    return {
      rows: data,
      peakDay: sums[bestIdx] > 0 ? DAY_LABELS[bestIdx] : null,
      peakAmount: sums[bestIdx],
    };
  }, [expenses]);

  const formatAxis = (v: number) =>
    v >= 1000 ? `₹${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k` : `₹${v}`;

  return (
    <section className="glass-panel flex flex-col rounded-[24px] p-5">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-text-primary">
            Spending by Weekday
          </h2>
          <p className="text-xs text-text-secondary">
            See which days of the week cost the most
          </p>
        </div>
        {peakDay && (
          <div className="text-right text-xs tabular-nums">
            <p className="text-text-secondary">Peak day</p>
            <p className="font-bold text-saffron-dark">
              {peakDay} · {formatRupees(peakAmount)}
            </p>
          </div>
        )}
      </div>

      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E9E2D8" />
            <XAxis
              dataKey="day"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: '#5E607D', fontWeight: 600 }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tickFormatter={formatAxis}
              tick={{ fontSize: 10, fill: '#5E607D' }}
            />
            <Tooltip
              cursor={{ fill: 'rgba(58,134,255,0.06)' }}
              formatter={(value) => [formatRupees(Number(value ?? 0)), 'Total']}
              contentStyle={{
                backgroundColor: 'rgba(20, 21, 39, 0.92)',
                border: 'none',
                borderRadius: '10px',
                padding: '6px 10px',
                fontSize: '12px',
                color: '#FFFFFF',
              }}
              itemStyle={{ color: '#FFFFFF', fontWeight: 700 }}
              labelStyle={{ color: 'rgba(255,255,255,0.72)', marginBottom: '2px' }}
            />
            <Bar dataKey="amount" radius={[8, 8, 0, 0]} maxBarSize={32}>
              {rows.map((entry) => (
                <Cell
                  key={entry.day}
                  fill={entry.isPeak ? '#FF6B00' : '#3A86FF'}
                  fillOpacity={entry.amount > 0 ? 1 : 0.18}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
};

interface CategoryRadialChartProps {
  data: CategorySlice[];
  totalSpent: number;
}

export const CategoryRadialChart: React.FC<CategoryRadialChartProps> = ({
  data,
  totalSpent,
}) => {
  const chartData = useMemo(() => {
    return data
      .slice(0, 5)
      .map((item, idx) => ({
        name: item.name,
        amount: item.amount,
        pct: totalSpent > 0 ? Math.round((item.amount / totalSpent) * 100) : 0,
        fill: BAR_COLORS[idx % BAR_COLORS.length],
      }))
      .reverse();
  }, [data, totalSpent]);

  return (
    <section className="glass-panel flex flex-col rounded-[24px] p-5">
      <div className="mb-2">
        <h2 className="text-base font-bold text-text-primary">
          Top Categories Radial
        </h2>
        <p className="text-xs text-text-secondary">
          Concentration rings across your top 5 categories
        </p>
      </div>

      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <RadialBarChart
            cx="50%"
            cy="52%"
            innerRadius="24%"
            outerRadius="92%"
            barSize={14}
            data={chartData}
            startAngle={180}
            endAngle={-120}
          >
            <PolarAngleAxis
              type="number"
              domain={[0, 100]}
              angleAxisId={0}
              tick={false}
            />
            <RadialBar
              background={{ fill: 'rgba(20, 21, 39, 0.06)' }}
              dataKey="pct"
              cornerRadius={8}
            />
            <Tooltip
              formatter={(value, _name, item) => [
                `${value ?? 0}% · ${formatRupees(Number(item?.payload?.amount ?? 0))}`,
                String(item?.payload?.name ?? ''),
              ]}
              contentStyle={{
                backgroundColor: 'rgba(20, 21, 39, 0.92)',
                border: 'none',
                borderRadius: '10px',
                padding: '6px 10px',
                fontSize: '12px',
                color: '#FFFFFF',
              }}
              itemStyle={{ color: '#FFFFFF', fontWeight: 700 }}
            />
          </RadialBarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-1 flex flex-wrap justify-center gap-x-3.5 gap-y-1.5 text-xs text-text-secondary">
        {[...chartData].reverse().map((item) => (
          <span key={item.name} className="inline-flex items-center gap-1.5 tabular-nums">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: item.fill }}
              aria-hidden="true"
            />
            <span className="max-w-[96px] truncate font-medium text-text-primary">
              {item.name}
            </span>
            <span>{item.pct}%</span>
          </span>
        ))}
      </div>
    </section>
  );
};
