import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Bell,
  Calculator,
  Eye,
  FileText,
  Keyboard,
  PiggyBank,
  Plane,
  Plus,
  Receipt,
  Repeat,
  Search,
  Settings,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useVaulto } from '../context/VaultoContext';
import { runGlobalSearch, SearchResultKind } from '../domain/globalSearch';
import { AppRoute, Expense, SpaceType } from '../types/models';
import { formatRupees } from '../utils/formatters';

interface CommandPaletteModalProps {
  onClose: () => void;
  onNavigate: (route: AppRoute) => void;
  onEditExpense: (expense: Expense) => void;
  onOpenShortcuts: () => void;
}

const KIND_META: Record<
  SearchResultKind,
  { label: string; icon: React.ReactNode; route: AppRoute; plannerTab?: 'reminders' | 'vaults' | 'plans' | 'trips' | 'receipts' }
> = {
  expense: {
    label: 'Expense',
    icon: <Receipt size={14} />,
    route: 'home',
  },
  reminder: {
    label: 'Bill',
    icon: <Bell size={14} />,
    route: 'planner',
    plannerTab: 'reminders',
  },
  vault: {
    label: 'Vault',
    icon: <PiggyBank size={14} />,
    route: 'planner',
    plannerTab: 'vaults',
  },
  plan: {
    label: 'Plan',
    icon: <ShoppingBag size={14} />,
    route: 'planner',
    plannerTab: 'plans',
  },
  trip: {
    label: 'Trip',
    icon: <Plane size={14} />,
    route: 'planner',
    plannerTab: 'trips',
  },
  receipt: {
    label: 'Receipt',
    icon: <FileText size={14} />,
    route: 'planner',
    plannerTab: 'receipts',
  },
};

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  onClose,
  onNavigate,
  onEditExpense,
  onOpenShortcuts,
}) => {
  const {
    expenses,
    reminders,
    vaults,
    plans,
    trips,
    receipts,
    activeSpace,
    setSpace,
    togglePrivacyMode,
    privacyMode,
    setPendingPlannerTab,
  } = useVaulto();

  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const results = useMemo(
    () =>
      runGlobalSearch({
        query,
        expenses,
        reminders,
        vaults,
        plans,
        trips,
        receipts,
        limit: 24,
      }),
    [query, expenses, reminders, vaults, plans, trips, receipts]
  );

  const quickActions = [
    {
      id: 'act-add',
      label: 'Add Expense',
      hint: 'N',
      icon: <Plus size={14} />,
      run: () => {
        onClose();
        onNavigate('add_expense');
      },
    },
    {
      id: 'act-analytics',
      label: 'Open Analytics & Wrapped',
      hint: '',
      icon: <BarChart3 size={14} />,
      run: () => {
        onClose();
        onNavigate('analytics');
      },
    },
    {
      id: 'act-planner',
      label: 'Open Bills, Vaults & Trips',
      hint: '',
      icon: <Bell size={14} />,
      run: () => {
        onClose();
        onNavigate('planner');
      },
    },
    {
      id: 'act-tools',
      label: 'Open Calculators & Net Worth',
      hint: '',
      icon: <Calculator size={14} />,
      run: () => {
        onClose();
        onNavigate('tools');
      },
    },
    {
      id: 'act-space',
      label: `Switch to ${activeSpace === SpaceType.PERSONAL ? 'Family' : 'Personal'} Space`,
      hint: 'S',
      icon: <Repeat size={14} />,
      run: () => {
        setSpace(activeSpace === SpaceType.PERSONAL ? SpaceType.FAMILY : SpaceType.PERSONAL);
        onClose();
      },
    },
    {
      id: 'act-privacy',
      label: privacyMode ? 'Show Amounts' : 'Blur Amounts (Privacy)',
      hint: 'P',
      icon: <Eye size={14} />,
      run: () => {
        togglePrivacyMode();
        onClose();
      },
    },
    {
      id: 'act-settings',
      label: 'Open Settings & CSV Import',
      hint: '',
      icon: <Settings size={14} />,
      run: () => {
        onClose();
        onNavigate('settings');
      },
    },
    {
      id: 'act-keys',
      label: 'Keyboard Shortcuts',
      hint: '?',
      icon: <Keyboard size={14} />,
      run: () => {
        onClose();
        onOpenShortcuts();
      },
    },
  ];

  const handleSelectResult = (kind: SearchResultKind, rawExpense?: Expense) => {
    onClose();
    if (kind === 'expense' && rawExpense) {
      onEditExpense(rawExpense);
      return;
    }
    const meta = KIND_META[kind];
    if (meta.plannerTab) {
      setPendingPlannerTab(meta.plannerTab);
    }
    onNavigate(meta.route);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global search"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 p-3 pt-14 backdrop-blur-xs sm:p-6 sm:pt-20"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in glass-panel flex max-h-[78vh] w-full max-w-xl flex-col overflow-hidden rounded-[24px] border border-white/60 shadow-2xl"
      >
        {/* Search Input */}
        <div className="flex items-center gap-2.5 border-b border-divider px-4 py-3.5">
          <Search size={17} className="shrink-0 text-saffron" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='Search expenses, bills, receipts... try ">1000 upi"'
            className="w-full bg-transparent text-sm font-semibold text-text-primary outline-none placeholder:font-medium placeholder:text-text-secondary/60"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface-variant"
            >
              <X size={14} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close global search"
            className="hidden cursor-pointer rounded-md bg-surface-variant px-2 py-1 text-[10px] font-bold text-text-secondary sm:inline-block"
          >
            ESC
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-2.5">
          {!query.trim() ? (
            <div className="flex flex-col gap-1">
              <p className="px-2.5 pt-1 pb-1.5 text-[10px] font-bold tracking-wider text-text-secondary uppercase">
                Quick Actions
              </p>
              {quickActions.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={act.run}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-text-primary transition-colors hover:bg-saffron-container/60"
                >
                  <span className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface-variant text-text-secondary">
                      {act.icon}
                    </span>
                    {act.label}
                  </span>
                  {act.hint ? (
                    <kbd className="rounded-md bg-surface-variant px-1.5 py-0.5 text-[10px] font-bold text-text-secondary">
                      {act.hint}
                    </kbd>
                  ) : (
                    <ArrowRight size={13} className="text-text-secondary/50" />
                  )}
                </button>
              ))}
            </div>
          ) : results.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-xs font-semibold text-text-secondary">
                No matches for &ldquo;{query}&rdquo;
              </p>
              <p className="mt-1 text-[11px] text-text-secondary/75">
                Tip: combine filters like <strong>&gt;500 upi</strong> or <strong>netflix</strong>.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              <p className="px-2.5 pt-1 pb-1.5 text-[10px] font-bold tracking-wider text-text-secondary uppercase">
                Matches ({results.length})
              </p>
              {results.map((item) => {
                const meta = KIND_META[item.kind];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectResult(item.kind, item.rawExpense)}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-saffron-container/60"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-surface-variant text-text-secondary">
                        {meta.icon}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-text-primary">
                          {item.title}
                        </p>
                        <p className="truncate text-[11px] text-text-secondary">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>
                    {item.amount !== undefined && (
                      <span className="privacy-amt shrink-0 text-xs font-extrabold tabular-nums text-text-primary">
                        {formatRupees(item.amount)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-divider/60 bg-surface-variant/35 px-4 py-2 text-[10px] font-medium text-text-secondary">
          <span>Filter tips: &gt;500 · &lt;200 · upi · card · cash</span>
          <span className="hidden sm:inline">⌘K / Ctrl+K anywhere</span>
        </div>
      </div>
    </div>
  );
};
