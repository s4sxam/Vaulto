import React from 'react';

interface CategoryChipProps {
  icon: React.ReactNode;
  name: string;
  selected: boolean;
  onClick: () => void;
}

export const CategoryChip: React.FC<CategoryChipProps> = ({
  icon,
  name,
  selected,
  onClick,
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`group inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-sm font-semibold whitespace-nowrap will-change-transform transition-[transform,background-color,border-color,color] duration-[220ms] ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron ${
        selected
          ? 'animate-chip-pop border-saffron bg-saffron text-white shadow-[0_4px_12px_rgba(255,107,0,0.28)]'
          : 'border-divider bg-card-bg text-text-primary hover:border-text-secondary/30 hover:bg-surface'
      }`}
    >
      <span
        className={`flex items-center justify-center transition-transform duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          selected ? 'scale-110' : 'group-hover:scale-110'
        }`}
        aria-hidden="true"
      >
        {icon}
      </span>
      <span>{name}</span>
    </button>
  );
};
