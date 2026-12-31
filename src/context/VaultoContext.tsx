import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { authRepository, GoogleSignInOutcome } from '../data/authRepository';
import { budgetRepository } from '../data/budgetRepository';
import { financeRepository } from '../data/financeRepository';
import { plannerRepository } from '../data/plannerRepository';
import { auth } from '../firebase/config';
import { useTheme } from '../hooks/useTheme';
import {
  Category,
  CategoryBudget,
  Expense,
  FamilyGroup,
  FuturePlan,
  Income,
  IncomeSource,
  PlanPriority,
  Reminder,
  ReminderFrequency,
  SpaceType,
  SplitParticipant,
  SplitRecord,
  UserProfile,
} from '../types/models';
import { DEFAULT_CATEGORIES } from '../utils/constants';
import { getDaysInMonth, isCurrentRealMonth } from '../utils/formatters';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'info' | 'warning';
}

interface VaultoContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  family: FamilyGroup | null;
  authLoading: boolean;
  familySkipped: boolean;
  activeSpace: SpaceType;
  month: number;
  year: number;
  darkMode: boolean;
  toggleDarkMode: () => void;
  categories: Category[];
  expenses: Expense[];
  reminders: Reminder[];
  plans: FuturePlan[];
  incomes: Income[];
  totalIncome: number;
  netCashflow: number;
  categoryBudgets: CategoryBudget[];
  splits: SplitRecord[];
  totalSpent: number;
  currentBudget: number;
  personalBudget: number;
  remaining: number;
  dailyAverage: number;
  toast: ToastMessage | null;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: () => void;
  setSpace: (space: SpaceType) => void;
  setMonth: (month: number, year: number) => void;
  signInWithGoogle: () => Promise<GoogleSignInOutcome>;
  signOut: () => Promise<void>;
  skipFamily: () => void;
  createFamily: (name: string, budget: number) => Promise<FamilyGroup | null>;
  joinFamily: (code: string) => Promise<boolean>;
  renameFamily: (name: string) => Promise<void>;
  leaveFamily: () => Promise<void>;
  updateFamilyBudget: (amount: number) => Promise<void>;
  setPersonalBudget: (amount: number) => Promise<void>;
  addExpense: (
    category: Category,
    amount: number,
    note: string,
    spentAt?: number
  ) => Promise<void>;
  updateExpense: (
    expense: Expense,
    category: Category,
    amount: number,
    note: string,
    spentAt: number
  ) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  addCustomCategory: (name: string, emoji: string) => Promise<Category | null>;
  updateEmoji: (emoji: string) => Promise<void>;
  addReminder: (input: {
    title: string;
    amount: number;
    dueDay: number;
    frequency: ReminderFrequency;
    categoryName: string;
    categoryEmoji: string;
    note: string;
  }) => Promise<void>;
  toggleReminderPaid: (reminder: Reminder, markAsExpense?: boolean) => Promise<void>;
  deleteReminder: (reminderId: string) => Promise<void>;
  addPlan: (input: {
    title: string;
    targetAmount: number;
    savedAmount: number;
    monthlySave: number;
    priority: PlanPriority;
    targetDate: string;
    categoryName: string;
    categoryEmoji: string;
    note: string;
  }) => Promise<void>;
  contributePlan: (plan: FuturePlan, delta: number) => Promise<void>;
  purchasePlan: (plan: FuturePlan, logExpense: boolean) => Promise<void>;
  deletePlan: (planId: string) => Promise<void>;
  addIncome: (input: {
    title: string;
    amount: number;
    source: IncomeSource;
    receivedAt: number;
    note: string;
  }) => Promise<void>;
  deleteIncome: (incomeId: string) => Promise<void>;
  setCategoryBudget: (categoryName: string, limitAmount: number) => Promise<void>;
  deleteCategoryBudget: (budgetId: string) => Promise<void>;
  addSplit: (input: {
    title: string;
    totalAmount: number;
    paidBy: string;
    participants: SplitParticipant[];
  }) => Promise<void>;
  toggleSplitParticipant: (split: SplitRecord, index: number) => Promise<void>;
  deleteSplit: (splitId: string) => Promise<void>;
}

const VaultoContext = createContext<VaultoContextValue | null>(null);

export const VaultoProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { darkMode, toggleDarkMode } = useTheme();
  const now = new Date();
  const [authLoading, setAuthLoading] = useState(true);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [family, setFamily] = useState<FamilyGroup | null>(null);
  const [familySkipped, setFamilySkipped] = useState(false);

  const [activeSpace, setActiveSpace] = useState<SpaceType>(SpaceType.PERSONAL);
  const [month, setMonthState] = useState<number>(now.getMonth() + 1);
  const [year, setYearState] = useState<number>(now.getFullYear());

  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [plans, setPlans] = useState<FuturePlan[]>([]);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [categoryBudgets, setCategoryBudgets] = useState<CategoryBudget[]>([]);
  const [splits, setSplits] = useState<SplitRecord[]>([]);
  const [personalBudget, setPersonalBudgetState] = useState<number>(0);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'success') => {
      if (toastTimer.current) {
        window.clearTimeout(toastTimer.current);
      }
      const id = Date.now();
      setToast({ id, text, tone });
      toastTimer.current = window.setTimeout(() => {
        setToast((prev) => (prev && prev.id === id ? null : prev));
      }, 2800);
    },
    []
  );

  const dismissToast = useCallback(() => {
    if (toastTimer.current) {
      window.clearTimeout(toastTimer.current);
    }
    setToast(null);
  }, []);

  // Auth readiness gate mirroring MainViewModel.kt splash gate
  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      if (!user) {
        setFirebaseUser(null);
        setProfile(null);
        setFamily(null);
        setExpenses([]);
        setReminders([]);
        setPlans([]);
        setIncomes([]);
        setCategoryBudgets([]);
        setSplits([]);
        setCategories(DEFAULT_CATEGORIES);
        setPersonalBudgetState(0);
        setAuthLoading(false);
        return;
      }

      setAuthLoading(true);
      setFirebaseUser(user);
      try {
        const ensured = await authRepository.ensureUserProfile(user);
        if (!active) return;
        setProfile(ensured);
      } catch (err) {
        console.error('Failed to load user profile:', err);
        if (active) setProfile(null);
      } finally {
        if (active) setAuthLoading(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const uid = firebaseUser?.uid ?? null;
  const familyId = profile?.familyId ?? '';

  // Subscribe to family document when user belongs to a family
  useEffect(() => {
    if (!uid || !familyId) {
      setFamily(null);
      return;
    }
    return budgetRepository.subscribeFamily(familyId, setFamily);
  }, [uid, familyId]);

  // Subscribe to custom categories
  useEffect(() => {
    if (!uid) {
      setCategories(DEFAULT_CATEGORIES);
      return;
    }
    return budgetRepository.subscribeUserCategories(uid, setCategories);
  }, [uid]);

  // Subscribe to reminders
  useEffect(() => {
    if (!uid) {
      setReminders([]);
      return;
    }
    return plannerRepository.subscribeReminders(uid, setReminders);
  }, [uid]);

  // Subscribe to future buy plans
  useEffect(() => {
    if (!uid) {
      setPlans([]);
      return;
    }
    return plannerRepository.subscribePlans(uid, setPlans);
  }, [uid]);

  // Subscribe to incomes for selected month/year
  useEffect(() => {
    if (!uid) {
      setIncomes([]);
      return;
    }
    return financeRepository.subscribeIncomes(uid, month, year, setIncomes);
  }, [uid, month, year]);

  // Subscribe to per-category budgets
  useEffect(() => {
    if (!uid) {
      setCategoryBudgets([]);
      return;
    }
    return financeRepository.subscribeCategoryBudgets(uid, setCategoryBudgets);
  }, [uid]);

  // Subscribe to split-bill history
  useEffect(() => {
    if (!uid) {
      setSplits([]);
      return;
    }
    return financeRepository.subscribeSplits(uid, setSplits);
  }, [uid]);

  // Subscribe to personal budget for selected month/year
  useEffect(() => {
    if (!uid) {
      setPersonalBudgetState(0);
      return;
    }
    return budgetRepository.subscribePersonalBudget(
      uid,
      month,
      year,
      setPersonalBudgetState
    );
  }, [uid, month, year]);

  // Subscribe to expenses for active space, month, and year
  const activeFamilyId = family?.id ?? '';
  useEffect(() => {
    if (!uid) {
      setExpenses([]);
      return;
    }
    if (activeSpace === SpaceType.PERSONAL) {
      return budgetRepository.subscribePersonalExpenses(
        uid,
        month,
        year,
        setExpenses
      );
    }
    if (activeSpace === SpaceType.FAMILY && activeFamilyId) {
      return budgetRepository.subscribeFamilyExpenses(
        activeFamilyId,
        month,
        year,
        setExpenses
      );
    }
    setExpenses([]);
    return undefined;
  }, [uid, activeFamilyId, activeSpace, month, year]);

  // Auto-backfill current member's profile snapshot in family doc if missing
  useEffect(() => {
    if (!uid || !family || !profile) return;
    const existingEntry = family.memberProfiles?.[uid];
    if (
      !existingEntry ||
      existingEntry.name !== profile.name ||
      existingEntry.emoji !== profile.emoji
    ) {
      void budgetRepository.syncMemberProfile(
        family.id,
        uid,
        { name: profile.name, emoji: profile.emoji },
        family.memberProfiles
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, family?.id, profile?.name, profile?.emoji]);

  const currentBudget = useMemo(() => {
    if (!uid) return 0;
    if (activeSpace === SpaceType.PERSONAL) return personalBudget;
    if (activeSpace === SpaceType.FAMILY && family) return family.monthlyBudget;
    return 0;
  }, [uid, family, activeSpace, personalBudget]);

  const totalSpent = useMemo(
    () => expenses.reduce((sum, item) => sum + item.amount, 0),
    [expenses]
  );

  const totalIncome = useMemo(
    () => incomes.reduce((sum, item) => sum + item.amount, 0),
    [incomes]
  );

  const netCashflow = totalIncome - totalSpent;

  const remaining = currentBudget - totalSpent;

  const dailyAverage = useMemo(() => {
    if (totalSpent === 0) return 0;
    const divisor = isCurrentRealMonth(month, year)
      ? Math.max(new Date().getDate(), 1)
      : getDaysInMonth(month, year);
    return totalSpent / divisor;
  }, [totalSpent, month, year]);

  const setMonth = useCallback((m: number, y: number) => {
    setMonthState(m);
    setYearState(y);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    return authRepository.signInWithGoogle();
  }, []);

  const signOut = useCallback(async () => {
    setFamilySkipped(false);
    setActiveSpace(SpaceType.PERSONAL);
    await authRepository.signOut();
  }, []);

  const skipFamily = useCallback(() => {
    setFamilySkipped(true);
  }, []);

  const createFamily = useCallback(
    async (name: string, budget: number) => {
      if (!uid) return null;
      const created = await budgetRepository.createFamily(uid, name, budget, {
        name: profile?.name || firebaseUser?.displayName || 'Member',
        emoji: profile?.emoji || 'avatar:family',
      });
      setFamilySkipped(false);
      setFamily(created);
      setProfile((prev) => (prev ? { ...prev, familyId: created.id } : prev));
      setActiveSpace(SpaceType.FAMILY);
      return created;
    },
    [uid, profile, firebaseUser]
  );

  const joinFamily = useCallback(
    async (code: string) => {
      if (!uid) return false;
      const joined = await budgetRepository.joinFamily(uid, code, {
        name: profile?.name || firebaseUser?.displayName || 'Member',
        emoji: profile?.emoji || 'avatar:family',
      });
      if (!joined) return false;
      setFamilySkipped(false);
      setFamily(joined);
      setProfile((prev) => (prev ? { ...prev, familyId: joined.id } : prev));
      setActiveSpace(SpaceType.FAMILY);
      return true;
    },
    [uid, profile, firebaseUser]
  );

  const renameFamily = useCallback(
    async (name: string) => {
      if (!activeFamilyId) return;
      await budgetRepository.renameFamily(activeFamilyId, name);
      showToast('Family name updated');
    },
    [activeFamilyId, showToast]
  );

  const leaveFamily = useCallback(async () => {
    if (!uid || !activeFamilyId) return;
    await budgetRepository.leaveFamily(uid, activeFamilyId);
    setFamily(null);
    setProfile((prev) => (prev ? { ...prev, familyId: '' } : prev));
    setActiveSpace(SpaceType.PERSONAL);
    setFamilySkipped(true);
    showToast('Left family group', 'info');
  }, [uid, activeFamilyId, showToast]);

  const updateFamilyBudget = useCallback(
    async (amount: number) => {
      if (!activeFamilyId) return;
      await budgetRepository.updateFamilyBudget(activeFamilyId, amount);
    },
    [activeFamilyId]
  );

  const setPersonalBudget = useCallback(
    async (amount: number) => {
      if (!uid) return;
      await budgetRepository.setPersonalBudget(uid, month, year, amount);
    },
    [uid, month, year]
  );

  const addExpense = useCallback(
    async (
      category: Category,
      amount: number,
      note: string,
      spentAt?: number
    ) => {
      if (!uid) return;
      const d = spentAt ? new Date(spentAt) : null;
      const targetMonth = d ? d.getMonth() + 1 : month;
      const targetYear = d ? d.getFullYear() : year;
      await budgetRepository.addExpense({
        spaceType: activeSpace,
        familyId: activeSpace === SpaceType.FAMILY ? activeFamilyId : '',
        userId: uid,
        userName: profile?.name || firebaseUser?.displayName || 'Member',
        userEmoji: profile?.emoji || 'avatar:family',
        categoryId: category.id,
        categoryName: category.name,
        categoryEmoji: category.emoji,
        amount,
        note: note.trim(),
        month: targetMonth,
        year: targetYear,
        spentAt,
      });
    },
    [uid, activeFamilyId, activeSpace, profile, firebaseUser, month, year]
  );

  const updateExpense = useCallback(
    async (
      expense: Expense,
      category: Category,
      amount: number,
      note: string,
      spentAt: number
    ) => {
      const d = new Date(spentAt);
      await budgetRepository.updateExpense(expense.id, {
        categoryId: category.id,
        categoryName: category.name,
        categoryEmoji: category.emoji,
        amount,
        note: note.trim(),
        month: d.getMonth() + 1,
        year: d.getFullYear(),
        spentAt,
      });
      showToast('Expense updated');
    },
    [showToast]
  );

  const deleteExpense = useCallback(
    async (id: string) => {
      await budgetRepository.deleteExpense(id);
      showToast('Expense removed', 'info');
    },
    [showToast]
  );

  const addCustomCategory = useCallback(
    async (name: string, emoji: string) => {
      if (!uid) return null;
      return budgetRepository.addCustomCategory(uid, name, emoji);
    },
    [uid]
  );

  const updateEmoji = useCallback(
    async (emoji: string) => {
      if (!uid || !profile) return;
      const previous = profile;
      setProfile({ ...profile, emoji });
      try {
        await authRepository.updateEmoji(uid, emoji);
      } catch (err) {
        setProfile(previous);
        throw err;
      }
    },
    [uid, profile]
  );

  // ─── REMINDERS & PLANS HANDLERS ───────────────────────────────────────────

  const addReminder = useCallback(
    async (input: {
      title: string;
      amount: number;
      dueDay: number;
      frequency: ReminderFrequency;
      categoryName: string;
      categoryEmoji: string;
      note: string;
    }) => {
      if (!uid) return;
      await plannerRepository.addReminder(uid, input);
      showToast('Reminder saved');
    },
    [uid, showToast]
  );

  const toggleReminderPaid = useCallback(
    async (reminder: Reminder, markAsExpense = false) => {
      if (!uid) return;
      const nowDate = new Date();
      const currentKey = `${nowDate.getMonth() + 1}-${nowDate.getFullYear()}`;
      const isAlreadyPaid = reminder.lastPaidMonth === currentKey;

      if (isAlreadyPaid) {
        await plannerRepository.setReminderPaidMonth(uid, reminder.id, '');
        showToast('Marked as unpaid', 'info');
        return;
      }

      await plannerRepository.setReminderPaidMonth(uid, reminder.id, currentKey);
      if (markAsExpense) {
        const matchedCat =
          categories.find((c) => c.name === reminder.categoryName) ??
          categories.find((c) => c.id === 'bills') ??
          categories[0];
        await budgetRepository.addExpense({
          spaceType: activeSpace,
          familyId: activeSpace === SpaceType.FAMILY ? activeFamilyId : '',
          userId: uid,
          userName: profile?.name || firebaseUser?.displayName || 'Member',
          userEmoji: profile?.emoji || 'avatar:family',
          categoryId: matchedCat?.id || 'bills',
          categoryName: reminder.categoryName,
          categoryEmoji: reminder.categoryEmoji,
          amount: reminder.amount,
          note: `${reminder.title} (Bill)`,
          month,
          year,
        });
        showToast('Paid and logged as expense');
      } else {
        showToast('Marked as paid');
      }
    },
    [uid, categories, activeSpace, activeFamilyId, profile, firebaseUser, month, year, showToast]
  );

  const deleteReminder = useCallback(
    async (reminderId: string) => {
      if (!uid) return;
      await plannerRepository.deleteReminder(uid, reminderId);
      showToast('Reminder deleted', 'info');
    },
    [uid, showToast]
  );

  const addPlan = useCallback(
    async (input: {
      title: string;
      targetAmount: number;
      savedAmount: number;
      monthlySave: number;
      priority: PlanPriority;
      targetDate: string;
      categoryName: string;
      categoryEmoji: string;
      note: string;
    }) => {
      if (!uid) return;
      await plannerRepository.addPlan(uid, input);
      showToast('Future buy plan created');
    },
    [uid, showToast]
  );

  const contributePlan = useCallback(
    async (plan: FuturePlan, delta: number) => {
      if (!uid) return;
      const next = Math.min(Math.max(plan.savedAmount + delta, 0), plan.targetAmount);
      await plannerRepository.updatePlanSaved(uid, plan.id, next);
      if (next >= plan.targetAmount) {
        showToast(`${plan.title} is fully funded`);
      } else {
        showToast(`Saved updated for ${plan.title}`);
      }
    },
    [uid, showToast]
  );

  const purchasePlan = useCallback(
    async (plan: FuturePlan, logExpense: boolean) => {
      if (!uid) return;
      await plannerRepository.markPlanPurchased(
        uid,
        plan.id,
        true,
        plan.targetAmount
      );
      if (logExpense) {
        const matchedCat =
          categories.find((c) => c.name === plan.categoryName) ??
          categories.find((c) => c.id === 'shopping') ??
          categories[0];
        await budgetRepository.addExpense({
          spaceType: activeSpace,
          familyId: activeSpace === SpaceType.FAMILY ? activeFamilyId : '',
          userId: uid,
          userName: profile?.name || firebaseUser?.displayName || 'Member',
          userEmoji: profile?.emoji || 'avatar:family',
          categoryId: matchedCat?.id || 'shopping',
          categoryName: plan.categoryName,
          categoryEmoji: plan.categoryEmoji,
          amount: Math.min(plan.targetAmount, 999_999),
          note: `${plan.title} (Planned Buy)`,
          month,
          year,
        });
        showToast(`Purchased and logged ${plan.title}`);
      } else {
        showToast(`${plan.title} marked purchased`);
      }
    },
    [uid, categories, activeSpace, activeFamilyId, profile, firebaseUser, month, year, showToast]
  );

  const deletePlan = useCallback(
    async (planId: string) => {
      if (!uid) return;
      await plannerRepository.deletePlan(uid, planId);
      showToast('Plan removed', 'info');
    },
    [uid, showToast]
  );

  // ─── INCOME, CATEGORY BUDGETS & SPLITS HANDLERS ──────────────────────────

  const addIncome = useCallback(
    async (input: {
      title: string;
      amount: number;
      source: IncomeSource;
      receivedAt: number;
      note: string;
    }) => {
      if (!uid) return;
      const d = new Date(input.receivedAt);
      await financeRepository.addIncome(uid, {
        ...input,
        month: d.getMonth() + 1,
        year: d.getFullYear(),
      });
      showToast('Income logged');
    },
    [uid, showToast]
  );

  const deleteIncome = useCallback(
    async (incomeId: string) => {
      if (!uid) return;
      await financeRepository.deleteIncome(uid, incomeId);
      showToast('Income removed', 'info');
    },
    [uid, showToast]
  );

  const setCategoryBudget = useCallback(
    async (categoryName: string, limitAmount: number) => {
      if (!uid) return;
      await financeRepository.setCategoryBudget(uid, categoryName, limitAmount);
      showToast(`${categoryName} cap saved`);
    },
    [uid, showToast]
  );

  const deleteCategoryBudget = useCallback(
    async (budgetId: string) => {
      if (!uid) return;
      await financeRepository.deleteCategoryBudget(uid, budgetId);
      showToast('Category cap removed', 'info');
    },
    [uid, showToast]
  );

  const addSplit = useCallback(
    async (input: {
      title: string;
      totalAmount: number;
      paidBy: string;
      participants: SplitParticipant[];
    }) => {
      if (!uid) return;
      await financeRepository.addSplit(uid, input);
      showToast('Split saved to history');
    },
    [uid, showToast]
  );

  const toggleSplitParticipant = useCallback(
    async (split: SplitRecord, index: number) => {
      if (!uid) return;
      const next = split.participants.map((p, i) =>
        i === index ? { ...p, settled: !p.settled } : p
      );
      await financeRepository.updateSplitParticipants(uid, split.id, next);
      showToast(next[index]?.settled ? 'Marked settled' : 'Marked unsettled', 'info');
    },
    [uid, showToast]
  );

  const deleteSplit = useCallback(
    async (splitId: string) => {
      if (!uid) return;
      await financeRepository.deleteSplit(uid, splitId);
      showToast('Split deleted', 'info');
    },
    [uid, showToast]
  );

  const value: VaultoContextValue = {
    firebaseUser,
    profile,
    family,
    authLoading,
    familySkipped,
    activeSpace,
    month,
    year,
    darkMode,
    toggleDarkMode,
    categories,
    expenses,
    reminders,
    plans,
    incomes,
    totalIncome,
    netCashflow,
    categoryBudgets,
    splits,
    totalSpent,
    currentBudget,
    personalBudget,
    remaining,
    dailyAverage,
    toast,
    showToast,
    dismissToast,
    setSpace: setActiveSpace,
    setMonth,
    signInWithGoogle,
    signOut,
    skipFamily,
    createFamily,
    joinFamily,
    renameFamily,
    leaveFamily,
    updateFamilyBudget,
    setPersonalBudget,
    addExpense,
    updateExpense,
    deleteExpense,
    addCustomCategory,
    updateEmoji,
    addReminder,
    toggleReminderPaid,
    deleteReminder,
    addPlan,
    contributePlan,
    purchasePlan,
    deletePlan,
    addIncome,
    deleteIncome,
    setCategoryBudget,
    deleteCategoryBudget,
    addSplit,
    toggleSplitParticipant,
    deleteSplit,
  };

  return (
    <VaultoContext.Provider value={value}>{children}</VaultoContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export function useVaulto(): VaultoContextValue {
  const ctx = useContext(VaultoContext);
  if (!ctx) throw new Error('useVaulto must be used inside VaultoProvider');
  return ctx;
}
