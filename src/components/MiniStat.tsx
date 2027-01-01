import React from 'react';

interface MiniStatProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  tint?: string;
  blurAmount?: boolean;
}

export const MiniStat: React.FC<MiniStatProps> = ({
  icon,
  label,
  value,
  tint = '#FF6B00',
  blurAmount = false,
}) => {
  return (
    <div className="glass-panel card-lift group flex items-center gap-3 rounded-2xl p-3.5">
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-[260ms] ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:scale-105"
        style={{ backgroundColor: `${tint}14`, color: tint }}
        aria-hidden="true"
      >
        {icon}
      </span>
      <div className="min-w-0">
        <p
          className={`truncate text-sm font-extrabold tabular-nums text-text-primary leading-tight sm:text-base ${
            blurAmount ? 'privacy-amt' : ''
          }`}
        >
          {value}
        </p>
        <p className="mt-0.5 text-xs font-medium text-text-secondary truncate">
          {label}
        </p>
      </div>
    </div>
  );
};
