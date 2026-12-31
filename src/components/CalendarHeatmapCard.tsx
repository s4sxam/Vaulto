import React, { useMemo, useState } from 'react';
import { CalendarDays, Plus, X } from 'lucide-react';
import { computeCalendarHeatmap } from '../domain/insights';
import { Expense } from '../types/models';
import { formatMonthYear, formatRupees } from '../utils/formatters';
import { CategoryIconBox } from './CategoryIcon';
import { SmoothAccordion } from './SmoothAccordion';

interface CalendarHeatmapCardProps {
  expenses: Expense[];
  budget: number;
  month: number;
  year: number;
  onAddOnDate: (dateStr: string) => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const LEVEL_STYLES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'bg-surface-variant/70 text-text-secondary hover:bg-surface-variant',
  1: 'bg-deep-green/18 text-deep-green hover:bg-deep-green/28 dark:bg-deep-green/25 dark:text-[#6ee7b7]',
  2: 'bg-deep-green/35 text-deep-green hover:bg-deep-green/45 dark:bg-deep-green/40 dark:text-white',
  3: 'bg-saffron/35 text-saffron-dark hover:bg-saffron/45 dark:bg-saffron/45 dark:text-white',
  4: 'bg-danger/75 text-white hover:bg-danger/85',
};

export const CalendarHeatmapCard: React.FC<CalendarHeatmapCardProps> = ({
  expenses,
  budget,
  month,
  year,
  onAddOnDate,
}) => {
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const heatmap = useMemo(
    () => computeCalendarHeatmap({ expenses, budget, month, year }),
    [expenses, budget, month, year]
  );

  const selectedCell = useMemo(
    () =>
      selectedDay !== null
        ? heatmap.cells.find((c) => c.day === selectedDay) ?? null
        : null,
    [heatmap.cells, selectedDay]
  );

  const selectedExpenses = useMemo(() => {
    if (selectedDay === null) return [];
    return expenses.filter((e) => {
      const d = new Date(e.date);
      return (
        d.getMonth() + 1 === month &&
        d.getFullYear() === year &&
        d.getDate() === selectedDay
      );
    });
  }, [expenses, month, year, selectedDay]);

  const monthLabel = formatMonthYear(month, year);

  return (
    <section className="glass-panel flex flex-col gap-3.5 rounded-[24px] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-saffron-container text-saffron-dark dark:text-saffron-light"
            aria-hidden="true"
          >
            <CalendarDays size={16} strokeWidth={2.2} />
          </span>
          <div>
            <h2 className="text-base font-bold text-text-primary leading-tight">
              Spending Heatmap
            </h2>
            <p className="text-[11px] text-text-secondary">
              {monthLabel} · Tap a day to inspect or log
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 text-[10px] font-semibold text-text-secondary">
          <span>Low</span>
          <span className="h-2.5 w-2.5 rounded-sm bg-surface-variant" />
          <span className="h-2.5 w-2.5 rounded-sm bg-deep-green/25" />
          <span className="h-2.5 w-2.5 rounded-sm bg-deep-green/45" />
          <span className="h-2.5 w-2.5 rounded-sm bg-saffron/45" />
          <span className="h-2.5 w-2.5 rounded-sm bg-danger/75" />
          <span>High</span>
        </div>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-bold uppercase tracking-wide text-text-secondary">
        {WEEKDAYS.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>

      {/* Calendar cells */}
      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: heatmap.firstWeekdayMon }).map((_, idx) => (
          <span key={`blank-${idx}`} aria-hidden="true" />
        ))}
        {heatmap.cells.map((cell) => {
          const active = selectedDay === cell.day;
          return (
            <button
              key={cell.dateStr}
              type="button"
              onClick={() =>
                setSelectedDay((prev) => (prev === cell.day ? null : cell.day))
              }
              aria-label={`${cell.dateStr}: ${formatRupees(cell.amount)}`}
              aria-pressed={active}
              className={`tactile-press flex min-h-[44px] cursor-pointer flex-col items-center justify-center rounded-xl px-1 py-1 text-center transition-all sm:min-h-[50px] ${
                LEVEL_STYLES[cell.level]
              } ${active ? 'ring-2 ring-text-primary ring-offset-2 ring-offset-surface' : ''}`}
            >
              <span className="text-[11px] font-bold leading-none tabular-nums">
                {cell.day}
              </span>
              {cell.amount > 0 && (
                <span className="privacy-amt mt-1 text-[9px] font-semibold leading-none tabular-nums opacity-90">
                  {cell.amount >= 1000
                    ? `₹${(cell.amount / 1000).toFixed(cell.amount >= 10000 ? 0 : 1)}k`
                    : `₹${Math.round(cell.amount)}`}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Day Drawer */}
      <SmoothAccordion open={selectedCell !== null}>
        {selectedCell && (
          <div className="glass-panel-subtle flex flex-col gap-2.5 rounded-2xl p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-text-primary">
                  {new Date(selectedCell.dateStr + 'T12:00:00').toLocaleDateString(
                    'en-IN',
                    { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }
                  )}
                </p>
                <p className="privacy-amt text-[11px] text-text-secondary tabular-nums">
                  {selectedCell.count === 0
                    ? 'No expenses logged (no-spend day!)'
                    : `${formatRupees(selectedCell.amount)} across ${selectedCell.count} ${selectedCell.count === 1 ? 'entry' : 'entries'}`}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onAddOnDate(selectedCell.dateStr)}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-saffron px-2.5 text-xs font-bold text-white hover:bg-saffron-dark"
                >
                  <Plus size={12} />
                  <span>Add</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDay(null)}
                  aria-label="Close day details"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-surface-variant text-text-secondary hover:text-text-primary"
                >
                  <X size={13} />
                </button>
              </div>
            </div>

            {selectedExpenses.length > 0 && (
              <div className="flex flex-col gap-1.5 border-t border-divider/60 pt-2">
                {selectedExpenses.map((exp) => (
                  <div
                    key={exp.id}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <CategoryIconBox
                        iconKey={exp.categoryEmoji}
                        name={exp.categoryName}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-text-primary">
                          {exp.note || exp.categoryName}
                        </p>
                        <p className="text-[10px] text-text-secondary">
                          {exp.categoryName}
                          {exp.paymentMethod ? ` · ${exp.paymentMethod}` : ''}
                        </p>
                      </div>
                    </div>
                    <span className="privacy-amt shrink-0 font-bold tabular-nums text-text-primary">
                      {formatRupees(exp.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </SmoothAccordion>
    </section>
  );
};
