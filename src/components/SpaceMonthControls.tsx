import React from 'react';
import { ChevronLeft, ChevronRight, Lock, Users } from 'lucide-react';
import { useVaulto } from '../context/VaultoContext';
import { SpaceType } from '../types/models';
import { formatMonthYear, isCurrentRealMonth } from '../utils/formatters';

interface SpaceMonthControlsProps {
  showMonth?: boolean;
  showSpace?: boolean;
}

const BUTTER_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

export const SpaceMonthControls: React.FC<SpaceMonthControlsProps> = ({
  showMonth = true,
  showSpace = true,
}) => {
  const { activeSpace, setSpace, month, year, setMonth } = useVaulto();
  const isCurrent = isCurrentRealMonth(month, year);
  const isFamily = activeSpace === SpaceType.FAMILY;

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
            className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] overflow-hidden rounded-lg will-change-transform transition-transform duration-[360ms]"
            style={{
              transitionTimingFunction: BUTTER_EASE,
              transform: isFamily ? 'translate3d(100%, 0, 0)' : 'translate3d(0, 0, 0)',
              backfaceVisibility: 'hidden',
            }}
          >
            <span
              className={`absolute inset-0 rounded-lg bg-personal-purple shadow-[0_3px_10px_rgba(139,47,201,0.3)] transition-opacity duration-[360ms] ${
                isFamily ? 'opacity-0' : 'opacity-100'
              }`}
              style={{ transitionTimingFunction: BUTTER_EASE }}
            />
            <span
              className={`absolute inset-0 rounded-lg bg-family-blue shadow-[0_3px_10px_rgba(58,134,255,0.3)] transition-opacity duration-[360ms] ${
                isFamily ? 'opacity-100' : 'opacity-0'
              }`}
              style={{ transitionTimingFunction: BUTTER_EASE }}
            />
          </span>
          <button
            type="button"
            role="tab"
            aria-selected={!isFamily}
            onClick={() => setSpace(SpaceType.PERSONAL)}
            className={`relative z-10 inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded-lg px-2.5 text-xs font-bold transition-[color,transform] duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.95] whitespace-nowrap ${
              !isFamily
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
            aria-selected={isFamily}
            onClick={() => setSpace(SpaceType.FAMILY)}
            className={`relative z-10 inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded-lg px-2.5 text-xs font-bold transition-[color,transform] duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.95] whitespace-nowrap ${
              isFamily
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
            className="group flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-text-secondary transition-[background-color,color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-surface-variant hover:text-text-primary active:scale-[0.90]"
          >
            <ChevronLeft
              size={14}
              className="transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-x-0.5"
            />
          </button>
          <span
            key={`${year}-${month}`}
            className="animate-month-pop min-w-[92px] px-1.5 text-center text-xs font-bold tabular-nums text-text-primary whitespace-nowrap"
          >
            {formatMonthYear(month, year)}
          </span>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            disabled={isCurrent}
            aria-label="Next month"
            className="group flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-text-secondary transition-[background-color,color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-surface-variant hover:text-text-primary active:scale-[0.90] disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ChevronRight
              size={14}
              className="transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5"
            />
          </button>
        </div>
      )}
    </div>
  );
};
