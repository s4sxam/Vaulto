import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from 'recharts';
import { Expense, SpaceType } from '../types/models';
import { formatRupees, getDaysInMonth, isCurrentRealMonth } from '../utils/formatters';

interface SpendingSparklineProps {
  expenses: Expense[];
  month: number;
  year: number;
  spaceType: SpaceType;
}

export const SpendingSparkline: React.FC<SpendingSparklineProps> = ({
  expenses,
  month,
  year,
  spaceType,
}) => {
  const accentColor = spaceType === SpaceType.FAMILY ? '#3A86FF' : '#9C27B0';
  const gradientId = `sparkline-fill-${spaceType}`;

  const data = useMemo(() => {
    const totals = new Map<number, number>();
    for (const exp of expenses) {
      const day = new Date(exp.date).getDate();
      totals.set(day, (totals.get(day) ?? 0) + exp.amount);
    }
    const endDay = isCurrentRealMonth(month, year)
      ? new Date().getDate()
      : getDaysInMonth(month, year);
    const startDay = Math.max(1, endDay - 6);
    const points: { label: string; amount: number }[] = [];
    for (let d = startDay; d <= endDay; d += 1) {
      points.push({
        label: String(d),
        amount: totals.get(d) ?? 0,
      });
    }
    return points;
  }, [expenses, month, year]);

  const weekTotal = useMemo(
    () => data.reduce((sum, p) => sum + p.amount, 0),
    [data]
  );

  return (
    <section className="glass-panel rounded-[22px] p-4">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-text-primary">
            7-Day Spending Pulse
          </h2>
          <p className="text-xs text-text-secondary">
            {data.length > 0
              ? `Days ${data[0].label}–${data[data.length - 1].label}`
              : 'Recent activity'}
          </p>
        </div>
        <span className="text-sm font-extrabold tabular-nums text-text-primary">
          {formatRupees(weekTotal)}
        </span>
      </div>

      <div className="h-24 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 6, right: 6, left: 6, bottom: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={accentColor} stopOpacity={0.28} />
                <stop offset="95%" stopColor={accentColor} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 11, fill: '#6B6B8A' }}
            />
            <Tooltip
              formatter={(value) => [
                formatRupees(Number(value ?? 0)),
                'Spent',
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
            <Area
              type="monotone"
              dataKey="amount"
              stroke={accentColor}
              strokeWidth={2.5}
              fill={`url(#${gradientId})`}
              activeDot={{ r: 4, fill: accentColor, stroke: '#FFFFFF', strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
};
