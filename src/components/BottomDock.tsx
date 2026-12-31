import React from 'react';
import {
  Calculator,
  CalendarClock,
  Home,
  PieChart,
  Plus,
} from 'lucide-react';
import { AppRoute } from '../types/models';

interface BottomDockProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  dueCount?: number;
}

export const BottomDock: React.FC<BottomDockProps> = ({
  activeRoute,
  onNavigate,
  dueCount = 0,
}) => {
  const navBtn = (
    route: AppRoute,
    label: string,
    Icon: typeof Home,
    badge?: number
  ) => {
    const active = activeRoute === route;
    return (
      <button
        type="button"
        onClick={() => onNavigate(route)}
        aria-label={label}
        aria-current={active ? 'page' : undefined}
        className={`relative flex h-12 min-w-[54px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-2 text-[11px] font-semibold transition-all duration-200 focus-visible:outline-2 focus-visible:outline-saffron whitespace-nowrap ${
          active
            ? 'bg-white/95 text-text-primary shadow-[0_4px_14px_rgba(20,21,39,0.08)] dark:bg-white/12 dark:shadow-[0_4px_14px_rgba(0,0,0,0.3)]'
            : 'text-text-secondary hover:bg-white/50 hover:text-text-primary dark:hover:bg-white/8'
        }`}
      >
        <span className="relative">
          <Icon
            size={18}
            strokeWidth={active ? 2.4 : 1.9}
            className={active ? 'text-saffron' : ''}
            aria-hidden="true"
          />
          {badge !== undefined && badge > 0 && (
            <span className="absolute -top-1.5 -right-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-danger px-1 text-[9px] font-bold text-white tabular-nums shadow-sm">
              {badge > 9 ? '9+' : badge}
            </span>
          )}
        </span>
        <span>{label}</span>
      </button>
    );
  };

  return (
    <div className="no-print pointer-events-none fixed right-0 bottom-[max(0.875rem,env(safe-area-inset-bottom))] left-0 z-30 flex justify-center px-3 sm:px-6">
      <nav
        aria-label="Primary navigation"
        className="glass-dock pointer-events-auto flex w-full max-w-md items-center gap-1 rounded-[24px] p-1.5"
      >
        {navBtn('home', 'Home', Home)}
        {navBtn('planner', 'Plans', CalendarClock, dueCount)}

        <button
          type="button"
          onClick={() => onNavigate('add_expense')}
          aria-label="Add Expense"
          title="Add Expense"
          className="mx-1 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#141527] text-white shadow-[0_8px_20px_rgba(20,21,39,0.28)] ring-1 ring-white/15 transition-all duration-200 hover:bg-saffron hover:scale-[1.04] active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron dark:bg-saffron dark:hover:bg-saffron-light"
        >
          <Plus size={22} strokeWidth={2.5} aria-hidden="true" />
        </button>

        {navBtn('tools', 'Tools', Calculator)}
        {navBtn('analytics', 'Stats', PieChart)}
      </nav>
    </div>
  );
};
