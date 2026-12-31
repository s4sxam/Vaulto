import React from 'react';
import {
  Calculator,
  CalendarClock,
  Home,
  PieChart,
  Plus,
  Settings,
  Users,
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
        className={`group relative flex h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-0.5 text-[9.5px] font-semibold tracking-tight transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.93] focus-visible:outline-2 focus-visible:outline-saffron whitespace-nowrap sm:px-2 sm:text-[11px] sm:tracking-normal ${
          active
            ? 'bg-white/95 text-text-primary shadow-[0_4px_14px_rgba(20,21,39,0.09)] dark:bg-white/14 dark:shadow-[0_4px_16px_rgba(0,0,0,0.35)]'
            : 'text-text-secondary hover:bg-white/55 hover:text-text-primary dark:hover:bg-white/8'
        }`}
      >
        <span
          className={`relative transition-transform duration-300 ease-[cubic-bezier(0.34,1.35,0.64,1)] ${
            active ? '-translate-y-0.5 scale-105' : 'group-hover:-translate-y-0.5'
          }`}
        >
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
        <span className="truncate max-w-full">{label}</span>
        <span
          aria-hidden="true"
          className={`absolute bottom-1 h-0.5 rounded-full bg-saffron transition-all duration-300 ${
            active ? 'w-4 opacity-100' : 'w-0 opacity-0'
          }`}
        />
      </button>
    );
  };

  return (
    <div className="no-print pointer-events-none fixed right-0 bottom-[max(0.875rem,env(safe-area-inset-bottom))] left-0 z-30 flex justify-center px-3 sm:px-6">
      <nav
        aria-label="Primary navigation"
        className="glass-dock pointer-events-auto grid w-full max-w-lg grid-cols-[repeat(3,minmax(0,1fr))_auto_repeat(3,minmax(0,1fr))] items-center gap-0.5 rounded-[24px] p-1.5 sm:gap-1"
      >
        {navBtn('home', 'Home', Home)}
        {navBtn('family', 'Family', Users)}
        {navBtn('planner', 'Plans', CalendarClock, dueCount)}

        <button
          type="button"
          onClick={() => onNavigate('add_expense')}
          aria-label="Add Expense"
          title="Add Expense"
          className="group mx-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#141527] text-white shadow-[0_8px_20px_rgba(20,21,39,0.28)] ring-1 ring-white/15 transition-all duration-300 ease-[cubic-bezier(0.34,1.35,0.64,1)] hover:scale-[1.06] hover:bg-saffron hover:shadow-[0_10px_24px_rgba(255,107,0,0.38)] active:scale-[0.92] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron dark:bg-saffron dark:hover:bg-saffron-light sm:mx-1.5 sm:h-12 sm:w-12"
        >
          <Plus
            size={22}
            strokeWidth={2.5}
            className="transition-transform duration-300 ease-[cubic-bezier(0.34,1.35,0.64,1)] group-hover:rotate-90"
            aria-hidden="true"
          />
        </button>

        {navBtn('tools', 'Tools', Calculator)}
        {navBtn('analytics', 'Stats', PieChart)}
        {navBtn('settings', 'Settings', Settings)}
      </nav>
    </div>
  );
};
