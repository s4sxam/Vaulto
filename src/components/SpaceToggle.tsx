import React from 'react';
import { Lock } from 'lucide-react';
import { SpaceType } from '../types/models';

interface SpaceToggleProps {
  active: SpaceType;
  onToggle: (space: SpaceType) => void;
}

export const SpaceToggle: React.FC<SpaceToggleProps> = ({ active, onToggle }) => {
  return (
    <div
      className="glass-panel inline-flex h-11 items-center rounded-full p-1"
      role="tablist"
      aria-label="Budget space"
    >
      <button
        type="button"
        role="tab"
        aria-selected={active === SpaceType.FAMILY}
        onClick={() => onToggle(SpaceType.FAMILY)}
        className={`flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-semibold whitespace-nowrap shrink-0 transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-family-blue ${
          active === SpaceType.FAMILY
            ? 'bg-family-blue text-white shadow-sm'
            : 'text-text-secondary hover:text-text-primary'
        }`}
      >
        <span className="text-sm leading-none" aria-hidden="true">👨‍👩‍👧‍👦</span>
        <span>Family</span>
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={active === SpaceType.PERSONAL}
        onClick={() => onToggle(SpaceType.PERSONAL)}
        className={`flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-semibold whitespace-nowrap shrink-0 transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-personal-purple ${
          active === SpaceType.PERSONAL
            ? 'bg-personal-purple text-white shadow-sm'
            : 'text-text-secondary hover:text-text-primary'
        }`}
      >
        <Lock size={14} strokeWidth={2.2} aria-hidden="true" />
        <span>Personal</span>
      </button>
    </div>
  );
};
