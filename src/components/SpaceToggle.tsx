import React from 'react';
import { Lock } from 'lucide-react';
import { SpaceType } from '../types/models';

interface SpaceToggleProps {
  active: SpaceType;
  onToggle: (space: SpaceType) => void;
}

export const SpaceToggle: React.FC<SpaceToggleProps> = ({ active, onToggle }) => {
  const isPersonal = active === SpaceType.PERSONAL;

  return (
    <div
      className="glass-panel relative grid h-11 min-w-[236px] grid-cols-2 items-center rounded-full p-1"
      role="tablist"
      aria-label="Budget space"
    >
      {/* Spring-sliding pill thumb */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full transition-all duration-350 ease-[cubic-bezier(0.34,1.32,0.64,1)] ${
          isPersonal
            ? 'translate-x-full bg-gradient-to-r from-[#7B1FA2] to-[#9C27B0] shadow-[0_4px_14px_rgba(139,47,201,0.34),inset_0_1px_0_rgba(255,255,255,0.28)]'
            : 'translate-x-0 bg-gradient-to-r from-[#2563EB] to-[#3A86FF] shadow-[0_4px_14px_rgba(58,134,255,0.34),inset_0_1px_0_rgba(255,255,255,0.28)]'
        }`}
      />

      <button
        type="button"
        role="tab"
        aria-selected={!isPersonal}
        onClick={() => onToggle(SpaceType.FAMILY)}
        className={`relative z-10 flex h-9 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold whitespace-nowrap shrink-0 transition-all duration-200 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-family-blue ${
          !isPersonal
            ? 'text-white'
            : 'text-text-secondary hover:text-text-primary'
        }`}
      >
        <span
          className={`text-sm leading-none transition-transform duration-300 ${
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
        className={`relative z-10 flex h-9 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold whitespace-nowrap shrink-0 transition-all duration-200 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-personal-purple ${
          isPersonal
            ? 'text-white'
            : 'text-text-secondary hover:text-text-primary'
        }`}
      >
        <Lock
          size={14}
          strokeWidth={2.2}
          className={`transition-transform duration-300 ${
            isPersonal ? 'scale-110 -rotate-6' : 'scale-100'
          }`}
          aria-hidden="true"
        />
        <span>Personal</span>
      </button>
    </div>
  );
};
