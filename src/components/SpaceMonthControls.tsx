import React from 'react';
import { ChevronLeft, ChevronRight, Lock, Users } from 'lucide-react';
import { useVaulto } from '../context/VaultoContext';
import { SpaceType } from '../types/models';
import { formatMonthYear, isCurrentRealMonth } from '../utils/formatters';

interface SpaceMonthControlsProps {
  showMonth?: boolean;
  showSpace?: boolean;
}

export const SpaceMonthControls: React.FC<SpaceMonthControlsProps> = ({
  showMonth = true,
  showSpace = true,
}) => {
  const { activeSpace, setSpace, month, year, setMonth } = useVaulto();
  const isCurrent = isCurrentRealMonth(month, year);

  const shiftMonth = (delta: number) => {
    const next = new Date(year, month - 1 + delta, 1);
    setMonth(next.getMonth() + 1, next.getFullYear());
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      {showSpace && (
        <div
          role="tablist"
          aria-label="Space switcher"
          className="glass-panel-subtle inline-flex items-center gap-0.5 rounded-xl p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeSpace === SpaceType.PERSONAL}
            onClick={() => setSpace(SpaceType.PERSONAL)}
            className={`inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-xs font-bold transition-all whitespace-nowrap ${
              activeSpace === SpaceType.PERSONAL
                ? 'bg-personal-purple text-white shadow-xs'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <Lock size={11} strokeWidth={2.3} aria-hidden="true" />
            <span>Personal</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSpace === SpaceType.FAMILY}
            onClick={() => setSpace(SpaceType.FAMILY)}
            className={`inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-xs font-bold transition-all whitespace-nowrap ${
              activeSpace === SpaceType.FAMILY
                ? 'bg-family-blue text-white shadow-xs'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <Users size={11} strokeWidth={2.3} aria-hidden="true" />
            <span>Family</span>
          </button>
        </div>
      )}

      {showMonth && (
        <div className="glass-panel-subtle inline-flex items-center gap-0.5 rounded-xl p-1">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-text-secondary hover:bg-surface-variant hover:text-text-primary"
          >
            <ChevronLeft size={14} />
          </button>
          <span className="min-w-[92px] px-1.5 text-center text-xs font-bold text-text-primary whitespace-nowrap">
            {formatMonthYear(month, year)}
          </span>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            disabled={isCurrent}
            aria-label="Next month"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-text-secondary hover:bg-surface-variant hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-30"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
};
