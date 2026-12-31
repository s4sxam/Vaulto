import React, { useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { BAR_COLORS } from '../utils/constants';
import { formatRupees } from '../utils/formatters';
import { CategoryIcon } from './CategoryIcon';

export interface CategorySlice {
  name: string;
  amount: number;
  iconKey: string;
}

interface CategoryDonutChartProps {
  data: CategorySlice[];
  totalSpent: number;
}

export const CategoryDonutChart: React.FC<CategoryDonutChartProps> = ({
  data,
  totalSpent,
}) => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const activeItem = activeIndex !== null ? data[activeIndex] ?? null : null;

  return (
    <section className="glass-panel flex flex-col rounded-[24px] p-5">
      <div className="mb-2">
        <h2 className="text-base font-bold text-text-primary">
          Category Share
        </h2>
        <p className="text-xs text-text-secondary">
          Hover or tap a slice to inspect spending
        </p>
      </div>

      <div className="relative h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="amount"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius="62%"
              outerRadius="86%"
              paddingAngle={2}
              stroke="none"
              onMouseEnter={(_, index) => setActiveIndex(index)}
              onMouseLeave={() => setActiveIndex(null)}
              onClick={(_, index) =>
                setActiveIndex((prev) => (prev === index ? null : index))
              }
            >
              {data.map((entry, idx) => (
                <Cell
                  key={entry.name}
                  fill={BAR_COLORS[idx % BAR_COLORS.length]}
                  opacity={
                    activeIndex === null || activeIndex === idx ? 1 : 0.35
                  }
                  style={{ cursor: 'pointer', transition: 'opacity 180ms ease' }}
                />
              ))}
            </Pie>
            <Tooltip
              formatter={(value, name) => [
                formatRupees(Number(value ?? 0)),
                String(name ?? ''),
              ]}
              contentStyle={{
                backgroundColor: '#1A1A2E',
                border: 'none',
                borderRadius: '10px',
                padding: '6px 10px',
                fontSize: '12px',
                color: '#FFFFFF',
              }}
              itemStyle={{ color: '#FFFFFF', fontWeight: 700 }}
            />
          </PieChart>
        </ResponsiveContainer>

        {/* Center live readout */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          {activeItem ? (
            <>
              <span
                className="flex h-8 w-8 items-center justify-center rounded-lg"
                style={{
                  backgroundColor: `${BAR_COLORS[(activeIndex ?? 0) % BAR_COLORS.length]}1A`,
                  color: BAR_COLORS[(activeIndex ?? 0) % BAR_COLORS.length],
                }}
              >
                <CategoryIcon
                  iconKey={activeItem.iconKey}
                  name={activeItem.name}
                  size={16}
                />
              </span>
              <span className="mt-1 max-w-[110px] truncate text-xs font-semibold text-text-secondary">
                {activeItem.name}
              </span>
              <span className="text-base font-extrabold tabular-nums text-text-primary">
                {formatRupees(activeItem.amount)}
              </span>
              <span className="text-[11px] font-semibold tabular-nums text-saffron">
                {totalSpent > 0
                  ? `${Math.round((activeItem.amount / totalSpent) * 100)}%`
                  : '0%'}
              </span>
            </>
          ) : (
            <>
              <span className="text-xs font-medium text-text-secondary">
                Total Spent
              </span>
              <span className="mt-0.5 text-lg font-extrabold tabular-nums text-text-primary">
                {formatRupees(totalSpent)}
              </span>
              <span className="text-[11px] text-text-secondary">
                {data.length} {data.length === 1 ? 'category' : 'categories'}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Compact unboxed legend */}
      <div className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1.5 text-xs text-text-secondary">
        {data.slice(0, 6).map((item, idx) => (
          <button
            key={item.name}
            type="button"
            onMouseEnter={() => setActiveIndex(idx)}
            onMouseLeave={() => setActiveIndex(null)}
            onClick={() =>
              setActiveIndex((prev) => (prev === idx ? null : idx))
            }
            className="inline-flex items-center gap-1.5 transition-opacity hover:text-text-primary"
            style={{
              opacity: activeIndex === null || activeIndex === idx ? 1 : 0.45,
            }}
          >
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: BAR_COLORS[idx % BAR_COLORS.length] }}
            />
            <span className="max-w-[110px] truncate">{item.name}</span>
          </button>
        ))}
      </div>
    </section>
  );
};
