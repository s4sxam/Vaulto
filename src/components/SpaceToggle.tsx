import React from 'react';
import { Lock } from 'lucide-react';
import { SpaceType } from '../types/models';

interface SpaceToggleProps {
  active: SpaceType;
  onToggle: (space: SpaceType) => void;
}

const BUTTER_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

export const SpaceToggle: React.FC<SpaceToggleProps> = ({ active, onToggle }) => {
  const isPersonal = active === SpaceType.PERSONAL;

  return (
    <div
      className="glass-panel relative grid h-11 min-w-[236px] grid-cols-2 items-center rounded-full p-1"
      role="tablist"
      aria-label="Budget space"
    >
      {/* Pure translate3d sliding pill thumb with stacked opacity-crossfading gradients */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] overflow-hidden rounded-full will-change-transform transition-transform duration-[380ms]"
        style={{
          transitionTimingFunction: BUTTER_EASE,
          transform: isPersonal ? 'translate3d(100%, 0, 0)' : 'translate3d(0, 0, 0)',
          backfaceVisibility: 'hidden',
        }}
      >
        <span
          className={`absolute inset-0 rounded-full bg-gradient-to-r from-[#2563EB] to-[#3A86FF] shadow-[0_4px_14px_rgba(58,134,255,0.34),inset_0_1px_0_rgba(255,255,255,0.28)] transition-opacity duration-[380ms] ${
            isPersonal ? 'opacity-0' : 'opacity-100'
          }`}
          style={{ transitionTimingFunction: BUTTER_EASE }}
        />
        <span
          className={`absolute inset-0 rounded-full bg-gradient-to-r from-[#7B1FA2] to-[#9C27B0] shadow-[0_4px_14px_rgba(139,47,201,0.34),inset_0_1px_0_rgba(255,255,255,0.28)] transition-opacity duration-[380ms] ${
            isPersonal ? 'opacity-100' : 'opacity-0'
          }`}
          style={{ transitionTimingFunction: BUTTER_EASE }}
        />
      </span>

      <button
        type="button"
        role="tab"
        aria-selected={!isPersonal}
        onClick={() => onToggle(SpaceType.FAMILY)}
        className={`relative z-10 flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold whitespace-nowrap shrink-0 transition-[color,transform] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-family-blue ${
          !isPersonal
            ? 'text-white'
            : 'text-text-secondary hover:text-text-primary'
        }`}
      >
        <span
          className={`text-sm leading-none will-change-transform transition-transform duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            !isPersonal ? 'scale-110' : 'scale-100'
          }`}
          aria-hidden="true"
        >
          👨‍👩‍👧‍👦
        </span>
        <span>Family</span>
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={isPersonal}
        onClick={() => onToggle(SpaceType.PERSONAL)}
        className={`relative z-10 flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold whitespace-nowrap shrink-0 transition-[color,transform] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-personal-purple ${
          isPersonal
            ? 'text-white'
            : 'text-text-secondary hover:text-text-primary'
        }`}
      >
        <Lock
          size={14}
          strokeWidth={2.2}
          className={`will-change-transform transition-transform duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isPersonal ? 'scale-110 -rotate-6' : 'scale-100 rotate-0'
          }`}
          aria-hidden="true"
        />
        <span>Personal</span>
      </button>
    </div>
  );
};
