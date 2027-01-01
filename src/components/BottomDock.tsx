import React, { useEffect, useRef, useState } from 'react';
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
  const [fabBurstKey, setFabBurstKey] = useState(0);
  const burstTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
    };
  }, []);

  const handleFabClick = () => {
    setFabBurstKey((k) => k + 1);
    if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
    burstTimerRef.current = window.setTimeout(() => setFabBurstKey(0), 440);
    onNavigate('add_expense');
  };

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
        className={`group relative flex h-12 min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl px-0.5 text-[9.5px] font-semibold tracking-tight transition-[background-color,color,transform,box-shadow] duration-[280ms] ease-[cubic-bezier(0.34,1.56,0.64,1)] active:scale-[0.88] focus-visible:outline-2 focus-visible:outline-saffron whitespace-nowrap sm:px-2 sm:text-[11px] sm:tracking-normal ${
          active
            ? 'bg-white/95 text-text-primary shadow-[0_6px_18px_rgba(255,107,0,0.16),0_2px_6px_rgba(20,21,39,0.08)] dark:bg-white/16 dark:shadow-[0_6px_20px_rgba(255,107,0,0.25)]'
            : 'text-text-secondary hover:bg-white/55 hover:text-text-primary dark:hover:bg-white/8'
        }`}
      >
        <span
          key={active ? `${route}-on` : `${route}-off`}
          className={`dock-icon-spring relative ${
            active
              ? 'animate-dock-pop'
              : 'group-hover:-translate-y-0.5 group-hover:scale-105'
          }`}
        >
          <Icon
            size={18}
            strokeWidth={active ? 2.4 : 1.9}
            className={active ? 'text-saffron drop-shadow-[0_2px_6px_rgba(255,107,0,0.4)]' : ''}
            aria-hidden="true"
          />
          {badge !== undefined && badge > 0 && (
            <span className="absolute -top-1.5 -right-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-danger px-1 text-[9px] font-bold text-white tabular-nums shadow-sm">
              {badge > 9 ? '9+' : badge}
            </span>
          )}
        </span>
        <span className="truncate max-w-full">{label}</span>
        {/* GPU scale-x active indicator bar (no width reflow) */}
        <span
          aria-hidden="true"
          className={`absolute bottom-1 h-0.5 w-4 origin-center rounded-full bg-saffron transition-[transform,opacity] duration-[360ms] ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
            active ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0'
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

        <div className="relative mx-1 shrink-0 sm:mx-1.5">
          {fabBurstKey > 0 && (
            <span
              key={fabBurstKey}
              aria-hidden="true"
              className="animate-fab-ring pointer-events-none absolute inset-0 rounded-2xl border-2 border-saffron/70"
            />
          )}
          <button
            type="button"
            onClick={handleFabClick}
            aria-label="Add Expense"
            title="Add Expense"
            className="group relative flex h-11 w-11 cursor-pointer items-center justify-center overflow-hidden rounded-2xl bg-[#141527] text-white shadow-[0_8px_20px_rgba(20,21,39,0.28)] ring-1 ring-white/15 will-change-transform transition-transform duration-[260ms] ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:scale-[1.07] active:scale-[0.9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron dark:bg-saffron sm:h-12 sm:w-12"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#FF6B00] to-[#FF8C3A] opacity-0 transition-opacity duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:opacity-100"
            />
            <Plus
              size={22}
              strokeWidth={2.5}
              className="relative z-10 will-change-transform transition-transform duration-[360ms] ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:rotate-90 group-active:rotate-90"
              aria-hidden="true"
            />
          </button>
        </div>

        {navBtn('tools', 'Tools', Calculator)}
        {navBtn('analytics', 'Stats', PieChart)}
        {navBtn('settings', 'Settings', Settings)}
      </nav>
    </div>
  );
};
