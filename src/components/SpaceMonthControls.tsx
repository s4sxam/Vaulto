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
          className="glass-panel-subtle relative grid min-w-[184px] grid-cols-2 items-center rounded-xl p-1"
        >
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg transition-all duration-300 ease-[cubic-bezier(0.34,1.32,0.64,1)] ${
              activeSpace === SpaceType.FAMILY
                ? 'translate-x-full bg-family-blue shadow-[0_3px_10px_rgba(58,134,255,0.3)]'
                : 'translate-x-0 bg-personal-purple shadow-[0_3px_10px_rgba(139,47,201,0.3)]'
            }`}
          />
          <button
            type="button"
            role="tab"
            aria-selected={activeSpace === SpaceType.PERSONAL}
            onClick={() => setSpace(SpaceType.PERSONAL)}
            className={`relative z-10 inline-flex h-7 items-center justify-center gap-1 rounded-lg px-2.5 text-xs font-bold transition-colors duration-200 active:scale-[0.96] whitespace-nowrap ${
              activeSpace === SpaceType.PERSONAL
                ? 'text-white'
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
            className={`relative z-10 inline-flex h-7 items-center justify-center gap-1 rounded-lg px-2.5 text-xs font-bold transition-colors duration-200 active:scale-[0.96] whitespace-nowrap ${
              activeSpace === SpaceType.FAMILY
                ? 'text-white'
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
