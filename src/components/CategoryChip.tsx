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
      className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold whitespace-nowrap transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron ${
        selected
          ? 'border-saffron bg-saffron text-white shadow-sm'
          : 'border-divider bg-card-bg text-text-primary hover:border-text-secondary/30 hover:bg-surface'
      }`}
    >
      <span className="flex items-center justify-center" aria-hidden="true">
        {icon}
      </span>
      <span>{name}</span>
    </button>
  );
};
