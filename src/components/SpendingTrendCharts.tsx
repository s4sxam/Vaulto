import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatRupees } from '../utils/formatters';

interface SpendingTrendChartsProps {
  byDay: Map<number, number>;
  lastDay: number;
  budget: number;
  monthLabel: string;
}

export const SpendingTrendCharts: React.FC<SpendingTrendChartsProps> = ({
  byDay,
  lastDay,
  budget,
  monthLabel,
}) => {
  const [mode, setMode] = useState<'daily' | 'pace'>('daily');
  const dailyPace = budget > 0 && lastDay > 0 ? budget / lastDay : 0;

  const series = useMemo(() => {
    let running = 0;
    const rows: {
      day: string;
      amount: number;
      cumulative: number;
      ideal: number;
      overPace: boolean;
    }[] = [];

    for (let d = 1; d <= lastDay; d += 1) {
      const amt = byDay.get(d) ?? 0;
      running += amt;
      rows.push({
        day: String(d),
        amount: amt,
        cumulative: Math.round(running),
        ideal: Math.round(dailyPace * d),
        overPace: dailyPace > 0 && amt > dailyPace,
      });
    }
    return rows;
  }, [byDay, lastDay, dailyPace]);

  const formatAxis = (v: number) => {
    if (v >= 1000) return `₹${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k`;
    return `₹${v}`;
  };

  return (
    <section className="glass-panel flex flex-col rounded-[24px] p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-text-primary">
            {mode === 'daily' ? 'Daily Spending' : 'Cumulative Burn Pace'}
          </h2>
          <p className="text-xs text-text-secondary">{monthLabel}</p>
        </div>

        {/* Clean segmented chart switcher */}
        <div
          className="relative grid min-w-[164px] grid-cols-2 items-center rounded-xl bg-surface-variant p-1"
          role="tablist"
          aria-label="Chart view"
        >
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-card-bg shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.34,1.32,0.64,1)] ${
              mode === 'pace' ? 'translate-x-full' : 'translate-x-0'
            }`}
          />
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'daily'}
            onClick={() => setMode('daily')}
            className={`relative z-10 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors duration-200 active:scale-[0.96] ${
              mode === 'daily'
                ? 'text-saffron'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            Daily
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'pace'}
            onClick={() => setMode('pace')}
            className={`relative z-10 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors duration-200 active:scale-[0.96] ${
              mode === 'pace'
                ? 'text-saffron'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            Burn Pace
          </button>
        </div>
      </div>

      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {mode === 'daily' ? (
            <BarChart
              data={series}
              margin={{ top: 8, right: 6, left: -12, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#EEEAE4"
              />
              <XAxis
                dataKey="day"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: '#6B6B8A' }}
                interval="preserveStartEnd"
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tickFormatter={formatAxis}
                tick={{ fontSize: 10, fill: '#6B6B8A' }}
              />
              <Tooltip
                cursor={{ fill: 'rgba(255,107,0,0.06)' }}
                formatter={(value) => [formatRupees(Number(value ?? 0)), 'Spent']}
                labelFormatter={(label) => `Day ${label}`}
                contentStyle={{
                  backgroundColor: '#1A1A2E',
                  border: 'none',
                  borderRadius: '10px',
                  padding: '6px 10px',
                  fontSize: '12px',
                  color: '#FFFFFF',
                }}
                itemStyle={{ color: '#FFFFFF', fontWeight: 700 }}
                labelStyle={{ color: 'rgba(255,255,255,0.72)', marginBottom: '2px' }}
              />
              {dailyPace > 0 && (
                <ReferenceLine
                  y={dailyPace}
                  stroke="#D32F2F"
                  strokeDasharray="4 4"
                  strokeOpacity={0.65}
                />
              )}
              <Bar dataKey="amount" radius={[6, 6, 0, 0]} maxBarSize={24}>
                {series.map((entry) => (
                  <Cell
                    key={entry.day}
                    fill={entry.overPace ? '#D32F2F' : '#FF6B00'}
                  />
                ))}
              </Bar>
            </BarChart>
          ) : (
            <AreaChart
              data={series}
              margin={{ top: 8, right: 6, left: -12, bottom: 0 }}
            >
              <defs>
                <linearGradient id="cumSpendFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#FF6B00" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#FF6B00" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#EEEAE4"
              />
              <XAxis
                dataKey="day"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: '#6B6B8A' }}
                interval="preserveStartEnd"
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tickFormatter={formatAxis}
                tick={{ fontSize: 10, fill: '#6B6B8A' }}
              />
              <Tooltip
                formatter={(value, name) => [
                  formatRupees(Number(value ?? 0)),
                  name === 'cumulative' ? 'Actual Spend' : 'Ideal Pace',
                ]}
                labelFormatter={(label) => `Day ${label}`}
                contentStyle={{
                  backgroundColor: '#1A1A2E',
                  border: 'none',
                  borderRadius: '10px',
                  padding: '6px 10px',
                  fontSize: '12px',
                  color: '#FFFFFF',
                }}
                itemStyle={{ color: '#FFFFFF', fontWeight: 700 }}
                labelStyle={{ color: 'rgba(255,255,255,0.72)', marginBottom: '2px' }}
              />
              {budget > 0 && (
                <Area
                  type="monotone"
                  dataKey="ideal"
                  stroke="#3A86FF"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  fill="none"
                />
              )}
              <Area
                type="monotone"
                dataKey="cumulative"
                stroke="#FF6B00"
                strokeWidth={2.5}
                fill="url(#cumSpendFill)"
                activeDot={{ r: 4, fill: '#FF6B00', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            </AreaChart>
          )}
        </ResponsiveContainer>
      </div>

      <p className="mt-2 text-xs text-text-secondary">
        {mode === 'daily'
          ? dailyPace > 0
            ? `Red bars exceed your ${formatRupees(dailyPace)}/day pace`
            : 'Set a monthly budget to see your daily pace line'
          : budget > 0
          ? 'Solid orange is actual spending · Dashed blue is ideal linear pace'
          : 'Set a monthly budget to compare against your ideal pace'}
      </p>
    </section>
  );
};
