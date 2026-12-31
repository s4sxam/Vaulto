import React from 'react';

export interface SegmentedTabItem<T extends string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: number;
}

interface AnimatedSegmentedTabsProps<T extends string> {
  items: readonly SegmentedTabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  size?: 'sm' | 'md';
  variant?: 'panel' | 'subtle';
  className?: string;
}

const BUTTER_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

/**
 * GPU-composited gliding segmented tabs matching Vaulto's frosted glass motion language.
 */
export function AnimatedSegmentedTabs<T extends string>({
  items,
  activeId,
  onChange,
  ariaLabel,
  size = 'md',
  variant = 'panel',
  className = '',
}: AnimatedSegmentedTabsProps<T>) {
  const activeIdx = Math.max(
    items.findIndex((i) => i.id === activeId),
    0
  );
  const count = Math.max(items.length, 1);

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`relative grid items-center ${
        variant === 'panel'
          ? 'glass-panel rounded-2xl p-1.5'
          : 'glass-panel-subtle rounded-xl p-1'
      } ${className}`}
      style={{
        gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))`,
      }}
    >
      {/* Gliding indicator pill */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute will-change-transform transition-transform duration-[360ms] ${
          variant === 'panel'
            ? 'top-1.5 bottom-1.5 left-1.5 rounded-xl bg-[#141527] shadow-[0_6px_16px_rgba(20,21,39,0.22)] dark:bg-saffron dark:shadow-[0_6px_18px_rgba(255,107,0,0.32)]'
            : 'top-1 bottom-1 left-1 rounded-lg bg-[#141527] shadow-xs dark:bg-saffron'
        }`}
        style={{
          width:
            variant === 'panel'
              ? `calc((100% - 12px) / ${count})`
              : `calc((100% - 8px) / ${count})`,
          transform: `translate3d(${activeIdx * 100}%, 0, 0)`,
          transitionTimingFunction: BUTTER_EASE,
          backfaceVisibility: 'hidden',
        }}
      />

      {items.map((item) => {
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.id)}
            className={`relative z-10 flex min-w-0 cursor-pointer items-center justify-center gap-1.5 font-bold whitespace-nowrap transition-[color,transform] duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-saffron ${
              size === 'sm'
                ? 'h-7 rounded-lg px-2.5 text-xs'
                : 'h-10 rounded-xl px-2 text-xs sm:text-sm'
            } ${
              isActive
                ? 'text-white'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            {item.icon && <span className="shrink-0">{item.icon}</span>}
            <span className="truncate">{item.label}</span>
            {item.badge !== undefined && item.badge > 0 && (
              <span
                className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums leading-none ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'bg-saffron-container text-saffron-dark dark:text-saffron-light'
                }`}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
