import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Bell,
  Calculator,
  CalendarClock,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Loader2,
  PiggyBank,
  Plus,
  Receipt,
  Search,
  Settings,
  ShoppingBag,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AnomalyAlertsBanner } from '../components/AnomalyAlertsBanner';
import { BudgetCard } from '../components/BudgetCard';
import { BudgetPaceBanner } from '../components/BudgetPaceBanner';
import { CategoryBudgetsCard } from '../components/CategoryBudgetsCard';
import {
  CategoryIcon,
  CategoryIconBox,
  resolveCategoryIcon,
} from '../components/CategoryIcon';
import { ExpenseRow } from '../components/ExpenseRow';
import { FamilyMemberSpendCard } from '../components/FamilyMemberSpendCard';
import { IncomeSection } from '../components/IncomeSection';
import { LiquidButton } from '../components/LiquidButton';
import { MiniStat } from '../components/MiniStat';
import { QuickTemplatesBar } from '../components/QuickTemplatesBar';
import { SafeToSpendCard } from '../components/SafeToSpendCard';
import { SmoothAccordion } from '../components/SmoothAccordion';
import { SpaceToggle } from '../components/SpaceToggle';
import { SpendingAlertsBanner } from '../components/SpendingAlertsBanner';
import { SpendingSparkline } from '../components/SpendingSparkline';
import { StreakCard } from '../components/StreakCard';
import { ThemeSwitch } from '../components/ThemeSwitch';
import { VaultoLogo } from '../components/VaultoLogo';
import { useVaulto } from '../context/VaultoContext';
import { budgetRepository } from '../data/budgetRepository';
import {
  ExpenseSortMode,
  filterAndSortExpenses,
  SmartFilterPreset,
} from '../domain/expenseFilters';
import { addAmounts } from '../domain/money';
import { computeVaultSummary } from '../domain/vaults';
import { Expense, ExpenseTemplate, PaymentMethod, SpaceType } from '../types/models';
import { PAYMENT_METHODS } from '../utils/constants';
import {
  formatMonthYear,
  formatRupees,
  isCurrentRealMonth,
  sanitizeNumericInput,
} from '../utils/formatters';
import { formatFirestoreActionError } from '../utils/firestoreSanitizers';
import { getReminderStatus } from '../utils/reminderStatus';

interface HomeScreenProps {
  onAddExpense: () => void;
  onUseTemplate: (template: ExpenseTemplate) => void;
  onEditExpense: (expense: Expense) => void;
  onAnalytics: () => void;
  onSettings: () => void;
  onTools: () => void;
  onPlanner: () => void;
  onFamily: () => void;
  onOpenCommandSearch?: () => void;
}

type SortMode = ExpenseSortMode;

const SMART_PRESETS: { id: SmartFilterPreset; label: string }[] = [
  { id: 'gt1000', label: '> ₹1,000' },
  { id: 'gt2000', label: '> ₹2,000' },
  { id: 'thisWeek', label: 'This Week' },
  { id: 'upi', label: 'UPI Only' },
  { id: 'card', label: 'Card Only' },
];

function getDateGroupLabel(epochMs: number): { key: string; label: string } {
  const d = new Date(epochMs);
  const today = new Date();
  const yest = new Date();
  yest.setDate(today.getDate() - 1);
  const dKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const tKey = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`;
  const yKey = `${yest.getFullYear()}-${yest.getMonth()}-${yest.getDate()}`;
  if (dKey === tKey) return { key: dKey, label: 'Today' };
  if (dKey === yKey) return { key: dKey, label: 'Yesterday' };
  return {
    key: dKey,
    label: d.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    }),
  };
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onAddExpense,
  onUseTemplate,
  onEditExpense,
  onAnalytics,
  onSettings,
  onTools,
  onPlanner,
  onFamily,
  onOpenCommandSearch,
}) => {
  const {
    profile,
    family,
    isFamilyAdmin,
    activeSpace,
    setSpace,
    darkMode,
    toggleDarkMode,
    privacyMode,
    togglePrivacyMode,
    pendingCategoryFilter,
    setPendingCategoryFilter,
    setPendingPlannerTab,
    expenses,
    reminders,
    plans,
    vaults,
    templates,
    categoryBudgets,
    alertRules,
    updateAlertRules,
    totalSpent,
    remaining,
    effectiveBudget,
    rolloverAmount,
    month,
    year,
    setMonth,
    setPersonalBudget,
    updateFamilyBudget,
    showToast,
    dailyAverage,
    deleteExpense,
    deleteTemplate,
  } = useVaulto();

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [methodFilter, setMethodFilter] = useState<PaymentMethod | 'ALL'>('ALL');
  const [smartPreset, setSmartPreset] = useState<SmartFilterPreset>('none');
  const [minAmountInput, setMinAmountInput] = useState('');
  const [maxAmountInput, setMaxAmountInput] = useState('');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [globalExpenses, setGlobalExpenses] = useState<Expense[] | null>(null);
  const [globalSearching, setGlobalSearching] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [monthSlideDir, setMonthSlideDir] = useState<'prev' | 'next' | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (pendingCategoryFilter) {
      setCategoryFilter(pendingCategoryFilter);
      setPendingCategoryFilter(null);
      window.setTimeout(() => {
        searchInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 150);
    }
  }, [pendingCategoryFilter, setPendingCategoryFilter]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (inField || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        onAddExpense();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onAddExpense]);

  const isCurrentMonth = isCurrentRealMonth(month, year);
  const monthLabel = formatMonthYear(month, year);

  const shiftMonth = (delta: number) => {
    setMonthSlideDir(delta < 0 ? 'prev' : 'next');
    const next = new Date(year, month - 1 + delta, 1);
    setMonth(next.getMonth() + 1, next.getFullYear());
    setCategoryFilter('ALL');
    setMethodFilter('ALL');
    setSmartPreset('none');
    setGlobalExpenses(null);
  };

  const handleGlobalSearch = async () => {
    const ownerOrFamilyId =
      activeSpace === SpaceType.FAMILY ? family?.id ?? '' : profile?.uid ?? '';
    if (!ownerOrFamilyId) return;
    setGlobalSearching(true);
    try {
      const toMs = Date.now();
      const fromMs = toMs - 183 * 86_400_000;
      const rows = await budgetRepository.fetchExpensesForRange(
        activeSpace,
        ownerOrFamilyId,
        fromMs,
        toMs
      );
      setGlobalExpenses(rows);
      showToast(`Loaded ${rows.length} expenses across the past 6 months`, 'info');
    } catch (err) {
      showToast(
        formatFirestoreActionError(err, 'Could not search past months.'),
        'warning'
      );
    } finally {
      setGlobalSearching(false);
    }
  };

  const handleUpdateBudget = async (amount: number) => {
    try {
      if (activeSpace === SpaceType.FAMILY && family) {
        await updateFamilyBudget(amount);
        showToast(`Family budget updated to ${formatRupees(amount)}`);
      } else {
        await setPersonalBudget(amount);
        showToast(`Personal budget set to ${formatRupees(amount)}`);
      }
    } catch (err) {
      showToast(formatFirestoreActionError(err, 'Could not update budget.'), 'warning');
      throw err;
    }
  };

  const handleDeleteExpense = async (id: string) => {
    try {
      await deleteExpense(id);
    } catch (err) {
      showToast(formatFirestoreActionError(err, 'Could not delete expense.'), 'warning');
    }
  };

  const cardTitle =
    activeSpace === SpaceType.FAMILY
      ? family?.name || 'Family'
      : profile?.name || 'Personal';

  const topCategory = useMemo((): {
    name: string;
    amount: number;
    iconKey: string;
  } | null => {
    if (expenses.length === 0) return null;
    const totals = new Map<string, { amount: number; iconKey: string }>();
    for (const e of expenses) {
      const prev = totals.get(e.categoryName);
      totals.set(e.categoryName, {
        amount: addAmounts(prev?.amount ?? 0, e.amount),
        iconKey: prev?.iconKey ?? e.categoryEmoji,
      });
    }
    const entries = Array.from(totals.entries()).map(([name, info]) => ({
      name,
      amount: info.amount,
      iconKey: info.iconKey,
    }));
    entries.sort((a, b) => b.amount - a.amount);
    return entries[0] ?? null;
  }, [expenses]);

  const nextReminder = useMemo(() => {
    const now = new Date();
    const unpaid = reminders
      .map((r) => ({ reminder: r, status: getReminderStatus(r, now) }))
      .filter((x) => !x.status.isPaid)
      .sort((a, b) => a.status.daysDiff - b.status.daysDiff);
    return unpaid[0] ?? null;
  }, [reminders]);

  const topPlan = useMemo(
    () => plans.find((p) => !p.purchased) ?? null,
    [plans]
  );

  const vaultSummary = useMemo(() => computeVaultSummary(vaults), [vaults]);

  const spotlightVaults = useMemo(() => {
    const active = vaults
      .filter((v) => v.currentAmount < v.targetAmount)
      .sort(
        (a, b) =>
          b.currentAmount / Math.max(b.targetAmount, 1) -
          a.currentAmount / Math.max(a.targetAmount, 1)
      );
    const list = active.length > 0 ? active : vaults;
    return list.slice(0, 2);
  }, [vaults]);

  const activeSourceExpenses = globalExpenses ?? expenses;

  const filterCategories = useMemo(() => {
    const seen = new Map<string, string>();
    for (const e of activeSourceExpenses) {
      if (!seen.has(e.categoryName)) {
        seen.set(e.categoryName, e.categoryEmoji);
      }
    }
    return Array.from(seen.entries()).map(([name, iconKey]) => ({ name, iconKey }));
  }, [activeSourceExpenses]);

  const availableMethods = useMemo(() => {
    const set = new Set<PaymentMethod>();
    for (const e of activeSourceExpenses) {
      if (e.paymentMethod) set.add(e.paymentMethod);
    }
    return PAYMENT_METHODS.filter((m) => set.has(m.id));
  }, [activeSourceExpenses]);

  const filteredExpenses = useMemo(() => {
    return filterAndSortExpenses(activeSourceExpenses, {
      query: searchQuery,
      category: categoryFilter,
      method: methodFilter,
      preset: smartPreset,
      minAmount: minAmountInput ? Number(minAmountInput) : undefined,
      maxAmount: maxAmountInput ? Number(maxAmountInput) : undefined,
      sortMode,
    });
  }, [
    activeSourceExpenses,
    categoryFilter,
    methodFilter,
    searchQuery,
    smartPreset,
    minAmountInput,
    maxAmountInput,
    sortMode,
  ]);

  const groupedExpenses = useMemo(() => {
    if (sortMode !== 'newest') return null;
    const groups: { key: string; label: string; total: number; items: Expense[] }[] = [];
    const map = new Map<string, { key: string; label: string; total: number; items: Expense[] }>();
    for (const exp of filteredExpenses) {
      const g = getDateGroupLabel(exp.date);
      let bucket = map.get(g.key);
      if (!bucket) {
        bucket = { key: g.key, label: g.label, total: 0, items: [] };
        map.set(g.key, bucket);
        groups.push(bucket);
      }
      bucket.total = addAmounts(bucket.total, exp.amount);
      bucket.items.push(exp);
    }
    return groups;
  }, [filteredExpenses, sortMode]);

  const hasFilters =
    categoryFilter !== 'ALL' ||
    methodFilter !== 'ALL' ||
    smartPreset !== 'none' ||
    minAmountInput.length > 0 ||
    maxAmountInput.length > 0 ||
    searchQuery.trim().length > 0 ||
    globalExpenses !== null;
  const topCatColor = topCategory
    ? resolveCategoryIcon(topCategory.iconKey, topCategory.name).color
    : '#FF6B00';

  return (
    <div className="animate-page-in min-h-screen pb-28">
      {/* Frosted sticky top bar */}
      <header className="glass-bar sticky top-0 z-20 border-b">
        <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-2 px-3.5 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <VaultoLogo size={32} className="shrink-0" />
            <div className="min-w-0">
              <h1 className="text-lg font-extrabold tracking-tight text-text-primary leading-tight whitespace-nowrap">
                Vaulto
              </h1>
              <p className="text-xs font-medium text-text-secondary leading-tight">
                {monthLabel}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="group flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-text-secondary transition-[background-color,color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-surface-variant hover:text-text-primary active:scale-[0.90] focus-visible:outline-2 focus-visible:outline-saffron"
            >
              <ChevronLeft className="h-4.5 w-4.5 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-x-0.5" />
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              disabled={isCurrentMonth}
              aria-label="Next month"
              className="group flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-text-secondary transition-[background-color,color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-surface-variant hover:text-text-primary active:scale-[0.90] focus-visible:outline-2 focus-visible:outline-saffron disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
            >
              <ChevronRight className="h-4.5 w-4.5 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5" />
            </button>
            <div className="mx-0.5 h-5 w-px bg-divider sm:mx-1" aria-hidden="true" />
            {onOpenCommandSearch && (
              <button
                type="button"
                onClick={onOpenCommandSearch}
                aria-label="Global search"
                title="Search everywhere (⌘K)"
                className="group flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-text-secondary transition-[background-color,color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-surface-variant hover:text-text-primary active:scale-[0.90] focus-visible:outline-2 focus-visible:outline-saffron"
              >
                <Search className="h-4.5 w-4.5 transition-transform duration-200 group-hover:scale-105" />
              </button>
            )}
            <button
              type="button"
              onClick={togglePrivacyMode}
              aria-label={privacyMode ? 'Show amounts' : 'Hide amounts'}
              title={privacyMode ? 'Show amounts' : 'Hide amounts'}
              className="group relative flex h-9 w-9 cursor-pointer items-center justify-center overflow-hidden rounded-xl text-text-secondary transition-[color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-surface-variant hover:text-text-primary active:scale-[0.90] focus-visible:outline-2 focus-visible:outline-saffron"
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 rounded-xl bg-saffron-container transition-opacity duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  privacyMode ? 'opacity-100' : 'opacity-0'
                }`}
              />
              <span
                className={`relative z-10 flex items-center justify-center transition-[transform,opacity,color] duration-[300ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  privacyMode
                    ? 'scale-105 text-saffron-dark dark:text-saffron-light'
                    : 'scale-100'
                }`}
              >
                <EyeOff
                  className={`h-4.5 w-4.5 transition-[transform,opacity] duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    privacyMode
                      ? 'scale-100 rotate-0 opacity-100'
                      : 'absolute scale-75 -rotate-12 opacity-0'
                  }`}
                />
                <Eye
                  className={`h-4.5 w-4.5 transition-[transform,opacity] duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    privacyMode
                      ? 'absolute scale-75 rotate-12 opacity-0'
                      : 'scale-100 rotate-0 opacity-100'
                  }`}
                />
              </span>
            </button>
            <ThemeSwitch
              size="sm"
              darkMode={darkMode}
              onToggle={toggleDarkMode}
              className="mx-0.5"
            />
            <button
              type="button"
              onClick={onSettings}
              aria-label="Settings"
              title="Settings"
              className="group flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-text-secondary transition-[background-color,color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-surface-variant hover:text-text-primary active:scale-[0.90] focus-visible:outline-2 focus-visible:outline-saffron"
            >
              <Settings className="h-4.5 w-4.5 will-change-transform transition-transform duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:rotate-45" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 pt-5 sm:px-6">
        {/* Space toggle */}
        <div className="animate-rise-in flex justify-center">
          <SpaceToggle
            active={activeSpace}
            onToggle={(s) => {
              setSpace(s);
              setCategoryFilter('ALL');
            }}
          />
        </div>

        {/* Month-scoped content with directional slide */}
        <div
          key={`${year}-${month}`}
          className={`flex flex-col gap-4 ${
            monthSlideDir === 'next'
              ? 'animate-slide-next'
              : monthSlideDir === 'prev'
              ? 'animate-slide-prev'
              : ''
          }`}
        >
        {/* Premium Budget Card */}
        <div className="animate-rise-in stagger-1">
          <BudgetCard
            spaceType={activeSpace}
            title={cardTitle}
            avatarKey={profile?.emoji}
            photoUrl={profile?.photoUrl}
            budget={effectiveBudget}
            spent={totalSpent}
            remaining={remaining}
            rolloverAmount={rolloverAmount}
            onUpdateBudget={
              activeSpace === SpaceType.PERSONAL || isFamilyAdmin
                ? handleUpdateBudget
                : undefined
            }
          />
        </div>

        {/* True Safe-to-Spend-Today Forecast */}
        {effectiveBudget > 0 && (
          <div className="animate-rise-in stagger-1">
            <SafeToSpendCard
              effectiveBudget={effectiveBudget}
              remainingBudget={remaining}
              reminders={reminders}
              month={month}
              year={year}
              onOpenPlanner={onPlanner}
            />
          </div>
        )}

        {/* Tactile Quick Actions Strip */}
        <div className="animate-rise-in stagger-1 grid grid-cols-3 gap-2.5">
          <LiquidButton
            variant="saffron"
            onClick={onAddExpense}
            className="h-11 rounded-2xl px-3 text-xs sm:text-sm"
          >
            <Plus className="h-4 w-4 shrink-0 will-change-transform transition-transform duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:rotate-90" />
            <span>Add Expense</span>
          </LiquidButton>

          <LiquidButton
            variant="glass"
            onClick={onTools}
            className="h-11 rounded-2xl px-3 text-xs sm:text-sm"
          >
            <Calculator className="h-4 w-4 shrink-0 text-family-blue will-change-transform transition-transform duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-0.5 group-hover:scale-110" />
            <span>Spend Test</span>
          </LiquidButton>

          <LiquidButton
            variant="glass"
            onClick={onPlanner}
            className="h-11 rounded-2xl px-3 text-xs sm:text-sm"
          >
            <CalendarClock className="h-4 w-4 shrink-0 text-personal-purple will-change-transform transition-transform duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-rotate-12 group-hover:scale-110" />
            <span>Bills &amp; Plans</span>
          </LiquidButton>
        </div>

        {/* Quick Expense Templates (1-tap shortcuts) */}
        {templates.length > 0 && (
          <div className="animate-rise-in stagger-1">
            <QuickTemplatesBar
              templates={templates}
              compact
              onUseTemplate={onUseTemplate}
              onDeleteTemplate={(id) =>
                void deleteTemplate(id).catch((err) =>
                  showToast(formatFirestoreActionError(err, 'Could not remove template.'), 'warning')
                )
              }
            />
          </div>
        )}

        {/* Custom Spending Alerts Banner */}
        <div className="animate-rise-in stagger-2">
          <SpendingAlertsBanner
            rules={alertRules}
            onSaveRules={updateAlertRules}
            budget={effectiveBudget}
            totalSpent={totalSpent}
            expenses={expenses}
            categoryBudgets={categoryBudgets}
          />
        </div>

        {/* Duplicate Expense & Price-Hike Alerts */}
        <AnomalyAlertsBanner
          expenses={expenses}
          reminders={reminders}
          onDeleteExpense={(id) => void handleDeleteExpense(id)}
          onOpenPlanner={onPlanner}
        />

        {/* Smart Budget Pace & Allowance Banner */}
        <div className="animate-rise-in stagger-2">
          <BudgetPaceBanner
            budget={effectiveBudget}
            spent={totalSpent}
            expenses={expenses}
            month={month}
            year={year}
          />
        </div>

        {/* Income & Net Cashflow */}
        <div className="animate-rise-in stagger-2">
          <IncomeSection />
        </div>

        {/* Compact Category Budgets & Alerts (shown when caps exist) */}
        <CategoryBudgetsCard compact />

        {/* Quick Upcoming Reminder + Top Future Plan Strip */}
        {(nextReminder || topPlan) && (
          <div className="animate-rise-in stagger-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {nextReminder && (
              <button
                type="button"
                onClick={onPlanner}
                className="glass-panel card-lift flex items-center justify-between gap-3 rounded-2xl p-3.5 text-left"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      nextReminder.status.state === 'overdue' ||
                      nextReminder.status.state === 'today'
                        ? 'bg-danger-bg text-danger'
                        : 'bg-saffron-container text-saffron-dark'
                    }`}
                  >
                    <Bell size={16} strokeWidth={2.2} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-text-primary">
                      {nextReminder.reminder.title}
                    </p>
                    <p className="text-[11px] font-medium text-text-secondary tabular-nums">
                      {nextReminder.status.label} · {formatRupees(nextReminder.reminder.amount)}
                    </p>
                  </div>
                </div>
                <ArrowRight size={14} className="shrink-0 text-text-secondary" />
              </button>
            )}

            {topPlan && (
              <button
                type="button"
                onClick={onPlanner}
                className="glass-panel card-lift flex items-center justify-between gap-3 rounded-2xl p-3.5 text-left"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-family-blue/12 text-family-blue">
                    <ShoppingBag size={16} strokeWidth={2.2} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-bold text-text-primary">
                        {topPlan.title}
                      </p>
                      <span className="shrink-0 text-[11px] font-bold tabular-nums text-family-blue">
                        {Math.round(
                          Math.min(
                            (topPlan.savedAmount / Math.max(topPlan.targetAmount, 1)) * 100,
                            100
                          )
                        )}
                        %
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-divider">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-family-blue to-personal-purple transition-all duration-500"
                        style={{
                          width: `${Math.min(
                            (topPlan.savedAmount / Math.max(topPlan.targetAmount, 1)) * 100,
                            100
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </button>
            )}
          </div>
        )}

        {/* Savings Vaults Spotlight Card */}
        <div className="animate-rise-in stagger-2">
          <button
            type="button"
            onClick={() => {
              setPendingPlannerTab('vaults');
              onPlanner();
            }}
            className="glass-panel card-lift tactile-press group flex w-full flex-col gap-3 rounded-2xl p-4 text-left"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-deep-green/12 text-deep-green dark:bg-deep-green/20">
                  <PiggyBank size={19} strokeWidth={2.2} />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-bold text-text-primary">
                      Savings Vaults
                    </p>
                    {vaults.length > 0 && (
                      <span className="rounded-lg bg-deep-green/12 px-2 py-0.5 text-[10px] font-bold text-deep-green tabular-nums">
                        {vaultSummary.activeCount > 0
                          ? `${vaultSummary.activeCount} active`
                          : `${vaultSummary.completedCount} reached`}
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-medium text-text-secondary">
                    {vaults.length > 0 ? (
                      <>
                        Total vaulted{' '}
                        <span className="privacy-amt font-bold text-text-primary tabular-nums">
                          {formatRupees(vaultSummary.totalSaved)}
                        </span>
                        {vaultSummary.totalTarget > 0 && (
                          <span className="privacy-amt tabular-nums">
                            {' '}
                            of {formatRupees(vaultSummary.totalTarget)}
                          </span>
                        )}
                      </>
                    ) : (
                      'Create goal buckets for emergency fund, trips & big buys'
                    )}
                  </p>
                </div>
              </div>
              <ArrowRight
                size={15}
                className="shrink-0 text-text-secondary transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5"
              />
            </div>

            {spotlightVaults.length > 0 && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {spotlightVaults.map((v) => {
                  const pct = Math.min(
                    (v.currentAmount / Math.max(v.targetAmount, 1)) * 100,
                    100
                  );
                  return (
                    <div
                      key={v.id}
                      className="glass-panel-subtle flex items-center gap-2.5 rounded-xl px-3 py-2"
                    >
                      <CategoryIconBox
                        iconKey={v.categoryEmoji}
                        name={v.title}
                        size="sm"
                        colorHex={v.accentColor}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-bold text-text-primary">
                            {v.title}
                          </span>
                          <span className="shrink-0 text-[11px] font-bold tabular-nums text-text-secondary">
                            {Math.round(pct)}%
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-divider">
                          <div
                            className="h-full rounded-full transition-[width] duration-[520ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: v.accentColor || '#0D9488',
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </button>
        </div>

        {/* Quick stats */}
        <div
          className={`animate-rise-in stagger-3 grid gap-3 ${
            topCategory ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2'
          }`}
        >
          <MiniStat
            icon={<Activity size={18} strokeWidth={2.2} />}
            label="Transactions"
            value={String(expenses.length)}
            tint="#3A86FF"
          />
          <MiniStat
            icon={<CalendarDays size={18} strokeWidth={2.2} />}
            label="Daily Avg"
            value={formatRupees(dailyAverage)}
            tint="#FF6B00"
            blurAmount
          />
          {topCategory && (
            <div className="col-span-2 sm:col-span-1">
              <MiniStat
                icon={
                  <CategoryIcon
                    iconKey={topCategory.iconKey}
                    name={topCategory.name}
                    size={18}
                  />
                }
                label={`Top · ${
                  totalSpent > 0
                    ? Math.round((topCategory.amount / totalSpent) * 100)
                    : 0
                }%`}
                value={topCategory.name}
                tint={topCatColor}
              />
            </div>
          )}
        </div>

        {/* 7-day interactive sparkline when expenses exist */}
        {expenses.length > 0 && (
          <div className="animate-rise-in stagger-3">
            <StreakCard
              expenses={expenses}
              budget={effectiveBudget}
              month={month}
              year={year}
              compact
            />
          </div>
        )}

        {expenses.length > 0 && (
          <div className="animate-rise-in stagger-4">
            <SpendingSparkline
              expenses={expenses}
              month={month}
              year={year}
              spaceType={activeSpace}
            />
          </div>
        )}

        {/* Family member spending chart & breakdown in Family space */}
        {activeSpace === SpaceType.FAMILY && family && (
          <div className="animate-rise-in stagger-4">
            <FamilyMemberSpendCard
              expenses={expenses}
              family={family}
              title="Spending by Family Member"
              subtitle={`${family.name} · ${monthLabel}`}
              onViewFamily={onFamily}
            />
          </div>
        )}

        {/* Recent expenses */}
        {expenses.length === 0 ? (
          <div className="animate-rise-in stagger-4 glass-panel flex flex-col items-center justify-center rounded-[24px] px-6 py-12 text-center">
            <span
              className="flex h-12 w-12 items-center justify-center rounded-2xl bg-saffron-container text-saffron"
              aria-hidden="true"
            >
              <Receipt size={24} strokeWidth={2} />
            </span>
            <p className="mt-3 text-base font-bold text-text-primary">
              No expenses recorded yet
            </p>
            <p className="mt-1 text-sm text-text-secondary">
              Start tracking your {activeSpace === SpaceType.FAMILY ? 'family' : 'personal'} spending for {monthLabel}.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              <LiquidButton
                variant="saffron"
                onClick={onAddExpense}
                className="h-11 rounded-xl px-4 text-sm"
              >
                <Plus className="h-4 w-4 transition-transform duration-[340ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:rotate-90" />
                <span>Add first expense</span>
              </LiquidButton>
              <LiquidButton
                variant="glass"
                onClick={onTools}
                className="h-11 rounded-xl px-4 text-sm font-semibold"
              >
                <Calculator className="h-4 w-4 text-family-blue transition-transform duration-[300ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-0.5" />
                <span>Test Monthly Spend</span>
              </LiquidButton>
            </div>
          </div>
        ) : (
          <section className="animate-rise-in stagger-5 mt-1 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-text-primary">
                Recent Expenses
              </h2>
              <div className="flex items-center gap-2">
                <select
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as SortMode)}
                  aria-label="Sort expenses"
                  className="glass-input h-8 rounded-lg px-2.5 text-xs font-semibold text-text-secondary outline-none focus:border-saffron"
                >
                  <option value="newest">Newest</option>
                  <option value="highest">Highest</option>
                  <option value="lowest">Lowest</option>
                </select>
                <button
                  type="button"
                  onClick={onAnalytics}
                  className="text-xs font-semibold text-saffron hover:text-saffron-dark whitespace-nowrap"
                >
                  Analytics →
                </button>
              </div>
            </div>

            {/* Live search, smart presets & optional cross-month lookup */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <div className="relative min-w-0 flex-1">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-text-secondary"
                  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search note, category, amount... (press /)"
                    aria-label="Search expenses"
                    className="glass-input h-10 w-full rounded-xl pl-10 pr-9 text-sm text-text-primary outline-none placeholder:text-text-secondary/65 focus:border-saffron"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute top-1/2 right-2.5 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-text-secondary hover:bg-black/5 hover:text-text-primary"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setShowAdvancedFilters((prev) => !prev)}
                  aria-label="Toggle smart filters"
                  aria-pressed={showAdvancedFilters}
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                    showAdvancedFilters || minAmountInput || maxAmountInput || globalExpenses
                      ? 'bg-saffron text-white'
                      : 'glass-panel-subtle text-text-secondary hover:bg-surface-variant hover:text-text-primary'
                  }`}
                >
                  <SlidersHorizontal size={16} />
                </button>
              </div>

              {/* Smart quick presets */}
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {SMART_PRESETS.map((p) => {
                  const active = smartPreset === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSmartPreset(active ? 'none' : p.id)}
                      className={`h-7 shrink-0 rounded-lg px-2.5 text-[11px] font-bold whitespace-nowrap transition-all ${
                        active
                          ? 'bg-[#141527] text-white dark:bg-saffron'
                          : 'glass-panel-subtle text-text-secondary hover:bg-surface-variant hover:text-text-primary'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={globalSearching}
                  onClick={() =>
                    globalExpenses ? setGlobalExpenses(null) : void handleGlobalSearch()
                  }
                  className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold whitespace-nowrap transition-all ${
                    globalExpenses
                      ? 'bg-family-blue text-white'
                      : 'glass-panel-subtle text-family-blue hover:bg-family-blue/12'
                  }`}
                >
                  {globalSearching ? (
                    <Loader2 size={11} className="animate-spin" />
                  ) : null}
                  <span>{globalExpenses ? 'Past 6 mo ✓' : 'Search 6 months'}</span>
                </button>
              </div>

              <SmoothAccordion open={showAdvancedFilters}>
                <div className="glass-panel-subtle grid grid-cols-2 gap-2 rounded-xl p-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-semibold text-text-secondary">
                      Min Amount (₹)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={minAmountInput}
                      onChange={(e) =>
                        setMinAmountInput(sanitizeNumericInput(e.target.value, { allowDecimal: true, maxDigits: 8 }))
                      }
                      placeholder="0"
                      className="glass-input h-8 rounded-lg px-2.5 text-xs tabular-nums text-text-primary outline-none focus:border-saffron"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-semibold text-text-secondary">
                      Max Amount (₹)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={maxAmountInput}
                      onChange={(e) =>
                        setMaxAmountInput(sanitizeNumericInput(e.target.value, { allowDecimal: true, maxDigits: 8 }))
                      }
                      placeholder="Any"
                      className="glass-input h-8 rounded-lg px-2.5 text-xs tabular-nums text-text-primary outline-none focus:border-saffron"
                    />
                  </label>
                </div>
              </SmoothAccordion>

              {(filterCategories.length > 1 || availableMethods.length > 0) && (
                <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryFilter('ALL');
                      setMethodFilter('ALL');
                      setSmartPreset('none');
                    }}
                    className={`h-8 shrink-0 rounded-xl px-3 text-xs font-semibold whitespace-nowrap transition-all ${
                      categoryFilter === 'ALL' &&
                      methodFilter === 'ALL' &&
                      smartPreset === 'none'
                        ? 'bg-[#141527] text-white dark:bg-saffron'
                        : 'glass-panel-subtle text-text-secondary hover:bg-surface-variant hover:text-text-primary'
                    }`}
                  >
                    All
                  </button>
                  {filterCategories.map((cat) => (
                    <button
                      key={cat.name}
                      type="button"
                      onClick={() => setCategoryFilter(cat.name)}
                      className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap transition-all ${
                        categoryFilter === cat.name
                          ? 'bg-saffron text-white shadow-sm'
                          : 'glass-panel-subtle text-text-secondary hover:bg-surface-variant hover:text-text-primary'
                      }`}
                    >
                      <CategoryIcon iconKey={cat.iconKey} name={cat.name} size={13} />
                      <span>{cat.name}</span>
                    </button>
                  ))}
                  {availableMethods.length > 0 && (
                    <div className="mx-0.5 h-4 w-px shrink-0 bg-divider" aria-hidden="true" />
                  )}
                  {availableMethods.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        setMethodFilter((prev) => (prev === m.id ? 'ALL' : m.id))
                      }
                      className={`h-8 shrink-0 rounded-xl px-3 text-xs font-semibold whitespace-nowrap transition-all ${
                        methodFilter === m.id
                          ? 'text-white shadow-sm'
                          : 'glass-panel-subtle text-text-secondary hover:bg-surface-variant hover:text-text-primary'
                      }`}
                      style={
                        methodFilter === m.id ? { backgroundColor: m.color } : undefined
                      }
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {filteredExpenses.length === 0 ? (
              <div className="glass-panel flex flex-col items-center justify-center rounded-2xl px-6 py-10 text-center">
                <p className="text-sm font-semibold text-text-secondary">
                  No matching expenses
                </p>
                {hasFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setCategoryFilter('ALL');
                      setMethodFilter('ALL');
                      setSmartPreset('none');
                      setMinAmountInput('');
                      setMaxAmountInput('');
                      setGlobalExpenses(null);
                    }}
                    className="glass-panel-subtle mt-2 rounded-lg px-3 py-1.5 text-xs font-semibold text-text-primary hover:bg-surface-variant"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            ) : groupedExpenses ? (
              <div className="flex flex-col gap-4">
                {groupedExpenses.map((group) => (
                  <div key={group.key} className="flex flex-col gap-2">
                    <div className="flex items-center justify-between px-1 text-xs font-bold text-text-secondary">
                      <span>{group.label}</span>
                      <span className="privacy-amt tabular-nums">
                        −{formatRupees(group.total)}
                      </span>
                    </div>
                    {group.items.map((exp) => (
                      <ExpenseRow
                        key={exp.id}
                        iconKey={exp.categoryEmoji}
                        category={exp.categoryName}
                        note={exp.note}
                        amount={exp.amount}
                        date={exp.date}
                        memberName={exp.userName}
                        showMember={activeSpace === SpaceType.FAMILY}
                        paymentMethod={exp.paymentMethod}
                        canEdit={exp.userId === profile?.uid}
                        onEdit={() => onEditExpense(exp)}
                        onDelete={() => void handleDeleteExpense(exp.id)}
                      />
                    ))}
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {filteredExpenses.map((exp) => (
                  <ExpenseRow
                    key={exp.id}
                    iconKey={exp.categoryEmoji}
                    category={exp.categoryName}
                    note={exp.note}
                    amount={exp.amount}
                    date={exp.date}
                    memberName={exp.userName}
                    showMember={activeSpace === SpaceType.FAMILY}
                    paymentMethod={exp.paymentMethod}
                    canEdit={exp.userId === profile?.uid}
                    onEdit={() => onEditExpense(exp)}
                    onDelete={() => void handleDeleteExpense(exp.id)}
                  />
                ))}
              </div>
            )}
          </section>
        )}
        </div>
      </main>
    </div>
  );
};
