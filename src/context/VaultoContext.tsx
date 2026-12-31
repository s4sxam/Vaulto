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
import { budgetRepository, RequestJoinOutcome } from '../data/budgetRepository';
import { financeRepository } from '../data/financeRepository';
import { extrasRepository } from '../data/extrasRepository';
import { plannerRepository } from '../data/plannerRepository';
import { auth } from '../firebase/config';
import { useTheme } from '../hooks/useTheme';
import {
  Category,
  CategoryBudget,
  Expense,
  ExpenseTemplate,
  FamilyGroup,
  FamilyJoinRequest,
  FuturePlan,
  Income,
  IncomeSource,
  NetWorthCategory,
  NetWorthItem,
  NetWorthKind,
  PaymentMethod,
  PlanPriority,
  PublicProfile,
  Reminder,
  ReminderFrequency,
  SavingsVault,
  SpaceType,
  SpendingAlertRules,
  SplitParticipant,
  SplitRecord,
  TripBudget,
  UserProfile,
  VaultActivityType,
  WarrantyItem,
} from '../types/models';
import { MAX_EXPENSE_AMOUNT, DEFAULT_CATEGORIES } from '../utils/constants';
import { DEFAULT_ALERT_RULES, sanitizeAlertRules } from '../domain/alerts';
import { addAmounts, subtractAmounts, sumAmounts } from '../domain/money';
import { SYNCED_VAULTS_ITEM_ID } from '../domain/netWorth';
import { buildReminderPaidTogglePatch } from '../domain/recurrence';
import { MAX_TRIP_ITEMS } from '../domain/trips';
import { applyVaultTransaction } from '../domain/vaults';
import {
  formatFirestoreActionError,
  normalizeMemberProfile,
  sanitizeEpochMs,
} from '../utils/firestoreSanitizers';
import { generateId, getDaysInMonth, isCurrentRealMonth } from '../utils/formatters';
import { deleteReceiptPhotoLocal } from '../utils/receiptStorage';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'info' | 'warning';
  actionLabel?: string;
  onAction?: () => void;
}

interface VaultoContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  family: FamilyGroup | null;
  isFamilyAdmin: boolean;
  joinRequests: FamilyJoinRequest[];
  memberPublicProfiles: Record<string, PublicProfile>;
  authLoading: boolean;
  familyLoading: boolean;
  familySkipped: boolean;
  activeSpace: SpaceType;
  month: number;
  year: number;
  darkMode: boolean;
  toggleDarkMode: (e?: React.MouseEvent<HTMLElement>) => void;
  privacyMode: boolean;
  togglePrivacyMode: () => void;
  pendingCategoryFilter: string | null;
  setPendingCategoryFilter: (category: string | null) => void;
  pendingPlannerTab: 'reminders' | 'vaults' | 'plans' | 'trips' | 'receipts' | null;
  setPendingPlannerTab: (
    tab: 'reminders' | 'vaults' | 'plans' | 'trips' | 'receipts' | null
  ) => void;
  categories: Category[];
  expenses: Expense[];
  familyExpenses: Expense[];
  reminders: Reminder[];
  plans: FuturePlan[];
  vaults: SavingsVault[];
  netWorthItems: NetWorthItem[];
  templates: ExpenseTemplate[];
  trips: TripBudget[];
  receipts: WarrantyItem[];
  alertRules: SpendingAlertRules;
  updateAlertRules: (next: SpendingAlertRules) => void;
  incomes: Income[];
  totalIncome: number;
  netCashflow: number;
  savingsRate: number | null;
  categoryBudgets: CategoryBudget[];
  splits: SplitRecord[];
  totalSpent: number;
  currentBudget: number;
  effectiveBudget: number;
  rolloverEnabled: boolean;
  rolloverAmount: number;
  toggleRollover: () => void;
  personalBudget: number;
  remaining: number;
  dailyAverage: number;
  toast: ToastMessage | null;
  showToast: (
    text: string,
    tone?: ToastMessage['tone'],
    action?: { label: string; onAction: () => void }
  ) => void;
  dismissToast: () => void;
  setSpace: (space: SpaceType) => void;
  setMonth: (month: number, year: number) => void;
  signInWithGoogle: () => Promise<GoogleSignInOutcome>;
  signOut: () => Promise<void>;
  skipFamily: () => void;
  checkUsernameAvailable: (
    username: string
  ) => Promise<{ valid: boolean; normalized: string; available: boolean }>;
  saveProfileSetup: (input: {
    name: string;
    username: string;
    emoji: string;
    photoUrl: string;
  }) => Promise<void>;
  createFamily: (name: string, budget: number) => Promise<FamilyGroup | null>;
  requestJoinFamily: (code: string) => Promise<RequestJoinOutcome>;
  cancelJoinRequest: (familyId: string) => Promise<void>;
  approveJoinRequest: (request: FamilyJoinRequest) => Promise<void>;
  rejectJoinRequest: (requestUid: string) => Promise<void>;
  addMemberByIdentifier: (
    identifier: string
  ) => Promise<{ ok: boolean; message: string }>;
  removeFamilyMember: (targetUid: string) => Promise<void>;
  promoteToAdmin: (targetUid: string) => Promise<void>;
  removeAdminRole: (targetUid: string) => Promise<void>;
  switchPrimaryAdmin: (targetUid: string) => Promise<void>;
  renameFamily: (name: string) => Promise<void>;
  leaveFamily: () => Promise<void>;
  updateFamilyBudget: (amount: number) => Promise<void>;
  setPersonalBudget: (amount: number) => Promise<void>;
  addExpense: (
    category: Category,
    amount: number,
    note: string,
    spentAt?: number,
    paymentMethod?: PaymentMethod
  ) => Promise<void>;
  addSplitExpensesBatch: (
    lines: readonly {
      category: Category;
      amount: number;
      note: string;
    }[],
    spentAt?: number,
    paymentMethod?: PaymentMethod
  ) => Promise<void>;
  updateExpense: (
    expense: Expense,
    category: Category,
    amount: number,
    note: string,
    spentAt: number,
    paymentMethod?: PaymentMethod
  ) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  addCustomCategory: (name: string, emoji: string) => Promise<Category | null>;
  deleteCustomCategory: (categoryId: string) => Promise<void>;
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
  updateReminder: (
    reminderId: string,
    input: {
      title: string;
      amount: number;
      dueDay: number;
      frequency: ReminderFrequency;
      categoryName: string;
      categoryEmoji: string;
      note: string;
    }
  ) => Promise<void>;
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
  updatePlan: (
    planId: string,
    input: {
      title: string;
      targetAmount: number;
      savedAmount: number;
      monthlySave: number;
      priority: PlanPriority;
      targetDate: string;
      categoryName: string;
      categoryEmoji: string;
      note: string;
    }
  ) => Promise<void>;
  contributePlan: (plan: FuturePlan, delta: number) => Promise<void>;
  purchasePlan: (plan: FuturePlan, logExpense: boolean) => Promise<void>;
  deletePlan: (planId: string) => Promise<void>;
  addVault: (input: {
    title: string;
    targetAmount: number;
    currentAmount: number;
    monthlyTarget: number;
    categoryEmoji: string;
    accentColor: string;
    spaceType: SpaceType;
    targetDate: string;
    locked: boolean;
    note: string;
  }) => Promise<void>;
  updateVault: (
    vaultId: string,
    input: {
      title: string;
      targetAmount: number;
      monthlyTarget: number;
      categoryEmoji: string;
      accentColor: string;
      spaceType: SpaceType;
      targetDate: string;
      locked: boolean;
      note: string;
    }
  ) => Promise<void>;
  transactVault: (
    vault: SavingsVault,
    input: {
      type: VaultActivityType;
      amount: number;
      note?: string;
      alsoLogExpense?: boolean;
    }
  ) => Promise<void>;
  deleteVault: (vaultId: string) => Promise<void>;
  addIncome: (input: {
    title: string;
    amount: number;
    source: IncomeSource;
    receivedAt: number;
    note: string;
  }) => Promise<void>;
  updateIncome: (
    incomeId: string,
    input: {
      title: string;
      amount: number;
      source: IncomeSource;
      receivedAt: number;
      note: string;
    }
  ) => Promise<void>;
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
  addNetWorthItem: (input: {
    kind: NetWorthKind;
    category: NetWorthCategory;
    title: string;
    amount: number;
    institution: string;
    note: string;
  }) => Promise<void>;
  updateNetWorthItem: (
    itemId: string,
    input: {
      kind: NetWorthKind;
      category: NetWorthCategory;
      title: string;
      amount: number;
      institution: string;
      note: string;
    }
  ) => Promise<void>;
  syncVaultsToNetWorth: () => Promise<void>;
  deleteNetWorthItem: (itemId: string) => Promise<void>;
  addTemplate: (input: {
    label: string;
    categoryId: string;
    categoryName: string;
    categoryEmoji: string;
    amount: number;
    note: string;
    paymentMethod: PaymentMethod;
  }) => Promise<void>;
  deleteTemplate: (templateId: string) => Promise<void>;
  addTrip: (input: {
    title: string;
    budget: number;
    startDate: string;
    endDate: string;
    emoji: string;
    accentColor: string;
    note: string;
  }) => Promise<void>;
  updateTrip: (
    tripId: string,
    input: {
      title: string;
      budget: number;
      startDate: string;
      endDate: string;
      emoji: string;
      accentColor: string;
      note: string;
    }
  ) => Promise<void>;
  addTripItem: (
    trip: TripBudget,
    item: { title: string; amount: number; categoryName: string; date?: number }
  ) => Promise<void>;
  deleteTripItem: (trip: TripBudget, itemId: string) => Promise<void>;
  deleteTrip: (tripId: string) => Promise<void>;
  addReceipt: (input: {
    id?: string;
    title: string;
    merchant: string;
    amount: number;
    purchaseDate: string;
    warrantyMonths: number;
    categoryName: string;
    note: string;
    hasLocalPhoto: boolean;
  }) => Promise<string | undefined>;
  updateReceipt: (
    receiptId: string,
    input: {
      title: string;
      merchant: string;
      amount: number;
      purchaseDate: string;
      warrantyMonths: number;
      categoryName: string;
      note: string;
      hasLocalPhoto: boolean;
    }
  ) => Promise<void>;
  deleteReceipt: (receiptId: string) => Promise<void>;
}

const VaultoContext = createContext<VaultoContextValue | null>(null);

export const VaultoProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { darkMode, toggleDarkMode } = useTheme();
  const now = new Date();
  const [authLoading, setAuthLoading] = useState(true);
  const [familyLoading, setFamilyLoading] = useState(true);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [family, setFamily] = useState<FamilyGroup | null>(null);
  const [joinRequests, setJoinRequests] = useState<FamilyJoinRequest[]>([]);
  const [memberPublicProfiles, setMemberPublicProfiles] = useState<
    Record<string, PublicProfile>
  >({});
  const [familySkipped, setFamilySkipped] = useState(false);

  const [activeSpace, setActiveSpace] = useState<SpaceType>(SpaceType.PERSONAL);
  const [month, setMonthState] = useState<number>(now.getMonth() + 1);
  const [year, setYearState] = useState<number>(now.getFullYear());

  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [familyExpensesState, setFamilyExpensesState] = useState<Expense[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [plans, setPlans] = useState<FuturePlan[]>([]);
  const [vaults, setVaults] = useState<SavingsVault[]>([]);
  const [netWorthItems, setNetWorthItems] = useState<NetWorthItem[]>([]);
  const [templates, setTemplates] = useState<ExpenseTemplate[]>([]);
  const [trips, setTrips] = useState<TripBudget[]>([]);
  const [receipts, setReceipts] = useState<WarrantyItem[]>([]);
  const [alertRules, setAlertRules] = useState<SpendingAlertRules>({
    ...DEFAULT_ALERT_RULES,
  });
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [categoryBudgets, setCategoryBudgets] = useState<CategoryBudget[]>([]);
  const [splits, setSplits] = useState<SplitRecord[]>([]);
  const [personalBudget, setPersonalBudgetState] = useState<number>(0);

  const [privacyMode, setPrivacyMode] = useState<boolean>(false);
  const [pendingCategoryFilter, setPendingCategoryFilter] = useState<string | null>(null);
  const [pendingPlannerTab, setPendingPlannerTab] = useState<
    'reminders' | 'vaults' | 'plans' | 'trips' | 'receipts' | null
  >(null);

  const togglePrivacyMode = useCallback(() => {
    const uidKey = firebaseUser?.uid;
    setPrivacyMode((prev) => {
      const next = !prev;
      if (uidKey) {
        try {
          window.localStorage.setItem(`vaulto_privacy_${uidKey}`, next ? '1' : '0');
        } catch {
          // ignore storage errors
        }
      }
      return next;
    });
  }, [firebaseUser?.uid]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('privacy-mode', privacyMode);
    }
  }, [privacyMode]);

  const [rolloverEnabled, setRolloverEnabled] = useState<boolean>(false);
  const [rolloverAmount, setRolloverAmount] = useState<number>(0);

  const toggleRollover = useCallback(() => {
    const uidKey = firebaseUser?.uid;
    setRolloverEnabled((prev) => {
      const next = !prev;
      if (uidKey) {
        try {
          window.localStorage.setItem(`vaulto_rollover_${uidKey}`, next ? '1' : '0');
        } catch {
          // ignore storage errors
        }
      }
      return next;
    });
  }, [firebaseUser?.uid]);

  const updateAlertRules = useCallback(
    (next: SpendingAlertRules) => {
      const clean = sanitizeAlertRules(next);
      setAlertRules(clean);
      const uidKey = firebaseUser?.uid;
      if (uidKey) {
        try {
          window.localStorage.setItem(`vaulto_alerts_${uidKey}`, JSON.stringify(clean));
        } catch {
          // ignore storage errors
        }
      }
    },
    [firebaseUser?.uid]
  );

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimer = useRef<number | null>(null);
  const reminderBusyRef = useRef<Set<string>>(new Set());
  const planBusyRef = useRef<Set<string>>(new Set());
  const vaultBusyRef = useRef<Set<string>>(new Set());

  const showToast = useCallback(
    (
      text: string,
      tone: ToastMessage['tone'] = 'success',
      action?: { label: string; onAction: () => void }
    ) => {
      if (toastTimer.current) {
        window.clearTimeout(toastTimer.current);
      }
      const id = Date.now();
      setToast({
        id,
        text,
        tone,
        actionLabel: action?.label,
        onAction: action?.onAction,
      });
      toastTimer.current = window.setTimeout(
        () => {
          setToast((prev) => (prev && prev.id === id ? null : prev));
        },
        action ? 4500 : 2800
      );
    },
    []
  );

  const dismissToast = useCallback(() => {
    if (toastTimer.current) {
      window.clearTimeout(toastTimer.current);
    }
    setToast(null);
  }, []);

  const lastSyncToastAt = useRef<number>(0);
  const handleSubscriptionError = useCallback(
    (err: Error) => {
      const nowMs = Date.now();
      if (nowMs - lastSyncToastAt.current < 5000) return;
      lastSyncToastAt.current = nowMs;
      showToast(
        formatFirestoreActionError(
          err,
          'Sync paused. Check your connection or permissions.'
        ),
        'warning'
      );
    },
    [showToast]
  );

  // Auth readiness gate
  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      if (!user) {
        setFirebaseUser(null);
        setProfile(null);
        setFamily(null);
        setJoinRequests([]);
        setMemberPublicProfiles({});
        setExpenses([]);
        setFamilyExpensesState([]);
        setReminders([]);
        setPlans([]);
        setVaults([]);
        setNetWorthItems([]);
        setTemplates([]);
        setTrips([]);
        setReceipts([]);
        setAlertRules({ ...DEFAULT_ALERT_RULES });
        setIncomes([]);
        setCategoryBudgets([]);
        setSplits([]);
        setCategories(DEFAULT_CATEGORIES);
        setPersonalBudgetState(0);
        setFamilyLoading(false);
        setAuthLoading(false);
        return;
      }

      setAuthLoading(true);
      setFamilyLoading(true);
      setFirebaseUser(user);
      try {
        const ensured = await authRepository.ensureUserProfile(user);
        if (!active) return;
        setProfile(ensured);
      } catch (err) {
        console.error('Failed to load user profile:', err);
        if (active) {
          setProfile(null);
          setFamilyLoading(false);
          showToast(
            formatFirestoreActionError(err, 'Failed to load user profile.'),
            'warning'
          );
        }
      } finally {
        if (active) setAuthLoading(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [showToast]);

  const uid = firebaseUser?.uid ?? null;

  // Load account-scoped UI preferences strictly isolated by uid (never leak across accounts)
  useEffect(() => {
    if (!uid) {
      setPrivacyMode(false);
      setRolloverEnabled(false);
      setAlertRules({ ...DEFAULT_ALERT_RULES });
      return;
    }
    try {
      setPrivacyMode(window.localStorage.getItem(`vaulto_privacy_${uid}`) === '1');
      setRolloverEnabled(window.localStorage.getItem(`vaulto_rollover_${uid}`) === '1');
      const rawAlerts = window.localStorage.getItem(`vaulto_alerts_${uid}`);
      setAlertRules(
        rawAlerts ? sanitizeAlertRules(JSON.parse(rawAlerts)) : { ...DEFAULT_ALERT_RULES }
      );
    } catch {
      setPrivacyMode(false);
      setRolloverEnabled(false);
      setAlertRules({ ...DEFAULT_ALERT_RULES });
    }
  }, [uid]);

  // Authoritative real-time family membership discovery via members array-contains uid.
  // Guarantees family membership & members persist across logout/login, admin additions, and approvals.
  useEffect(() => {
    if (!uid) {
      setFamily(null);
      setFamilyLoading(false);
      return;
    }
    setFamilyLoading(true);
    return budgetRepository.subscribeUserFamilies(
      uid,
      (foundFamily) => {
        setFamily(foundFamily);
        setFamilyLoading(false);

        if (foundFamily) {
          setFamilySkipped(false);
        } else {
          setActiveSpace((prev) =>
            prev === SpaceType.FAMILY ? SpaceType.PERSONAL : prev
          );
        }
      },
      (err) => {
        setFamilyLoading(false);
        handleSubscriptionError(err);
      }
    );
  }, [uid, handleSubscriptionError]);

  // Sync user's familyId link outside the onSnapshot callback to avoid side effects in listeners
  const observedFamilyId = family?.id ?? '';
  const profileFamilyId = profile?.familyId ?? '';
  const profilePendingFamilyId = profile?.pendingFamilyId ?? '';
  useEffect(() => {
    if (!uid || !profile || familyLoading) return;
    if (observedFamilyId) {
      if (profileFamilyId === observedFamilyId && !profilePendingFamilyId) return;
      setProfile((prev) =>
        prev ? { ...prev, familyId: observedFamilyId, pendingFamilyId: '' } : prev
      );
      void authRepository
        .syncFamilyLink(uid, { familyId: observedFamilyId, pendingFamilyId: '' })
        .catch((err) => console.warn('Family link sync skipped:', err));
    } else if (profileFamilyId !== '') {
      setProfile((prev) => (prev ? { ...prev, familyId: '' } : prev));
      void authRepository
        .syncFamilyLink(uid, { familyId: '' })
        .catch((err) => console.warn('Family unlink sync skipped:', err));
    }
  }, [uid, profile, familyLoading, observedFamilyId, profileFamilyId, profilePendingFamilyId]);

  const isFamilyAdmin = useMemo(() => {
    if (!uid || !family) return false;
    if (family.admins.length > 0) {
      return family.admins.includes(uid);
    }
    return family.createdBy === uid;
  }, [uid, family]);

  // Subscribe to pending join requests ONLY when current user is an Admin
  useEffect(() => {
    if (!uid || !family?.id || !isFamilyAdmin) {
      setJoinRequests([]);
      return;
    }
    return budgetRepository.subscribeJoinRequests(
      family.id,
      setJoinRequests,
      handleSubscriptionError
    );
  }, [uid, family?.id, isFamilyAdmin, handleSubscriptionError]);

  // Fetch public profiles (photos, @usernames, names) for all current family members
  const memberListKey = family?.members.join(',') ?? '';
  const profilePhotoUrl = profile?.photoUrl ?? '';
  const profileUsername = profile?.username ?? '';
  const profileName = profile?.name ?? '';
  const profileEmoji = profile?.emoji ?? '';
  useEffect(() => {
    if (!uid || !memberListKey) {
      setMemberPublicProfiles({});
      return;
    }
    const memberIds = memberListKey.split(',').filter(Boolean);
    if (memberIds.length === 0) {
      setMemberPublicProfiles({});
      return;
    }
    let cancelled = false;
    void authRepository
      .getPublicProfiles(memberIds)
      .then((map) => {
        if (!cancelled) {
          setMemberPublicProfiles(map);
        }
      })
      .catch((err) => console.warn('Member public profiles lookup skipped:', err));
    return () => {
      cancelled = true;
    };
  }, [uid, memberListKey, profilePhotoUrl, profileUsername, profileName, profileEmoji]);

  // Subscribe to custom categories
  useEffect(() => {
    if (!uid) {
      setCategories(DEFAULT_CATEGORIES);
      return;
    }
    return budgetRepository.subscribeUserCategories(
      uid,
      setCategories,
      handleSubscriptionError
    );
  }, [uid, handleSubscriptionError]);

  // Subscribe to reminders
  useEffect(() => {
    if (!uid) {
      setReminders([]);
      return;
    }
    return plannerRepository.subscribeReminders(
      uid,
      setReminders,
      handleSubscriptionError
    );
  }, [uid, handleSubscriptionError]);

  // Subscribe to future buy plans
  useEffect(() => {
    if (!uid) {
      setPlans([]);
      return;
    }
    return plannerRepository.subscribePlans(
      uid,
      setPlans,
      handleSubscriptionError
    );
  }, [uid, handleSubscriptionError]);

  // Subscribe to savings vaults
  useEffect(() => {
    if (!uid) {
      setVaults([]);
      return;
    }
    return plannerRepository.subscribeVaults(
      uid,
      setVaults,
      handleSubscriptionError
    );
  }, [uid, handleSubscriptionError]);

  // Subscribe to net worth assets & liabilities
  useEffect(() => {
    if (!uid) {
      setNetWorthItems([]);
      return;
    }
    return financeRepository.subscribeNetWorthItems(
      uid,
      setNetWorthItems,
      handleSubscriptionError
    );
  }, [uid, handleSubscriptionError]);

  // Subscribe to quick expense templates
  useEffect(() => {
    if (!uid) {
      setTemplates([]);
      return;
    }
    return extrasRepository.subscribeTemplates(
      uid,
      setTemplates,
      handleSubscriptionError
    );
  }, [uid, handleSubscriptionError]);

  // Subscribe to trip & event budgets
  useEffect(() => {
    if (!uid) {
      setTrips([]);
      return;
    }
    return extrasRepository.subscribeTrips(
      uid,
      setTrips,
      handleSubscriptionError
    );
  }, [uid, handleSubscriptionError]);

  // Subscribe to receipt & warranty metadata
  useEffect(() => {
    if (!uid) {
      setReceipts([]);
      return;
    }
    return extrasRepository.subscribeReceipts(
      uid,
      setReceipts,
      handleSubscriptionError
    );
  }, [uid, handleSubscriptionError]);

  // Subscribe to incomes for selected month/year
  useEffect(() => {
    if (!uid) {
      setIncomes([]);
      return;
    }
    return financeRepository.subscribeIncomes(
      uid,
      month,
      year,
      setIncomes,
      handleSubscriptionError
    );
  }, [uid, month, year, handleSubscriptionError]);

  // Subscribe to per-category budgets
  useEffect(() => {
    if (!uid) {
      setCategoryBudgets([]);
      return;
    }
    return financeRepository.subscribeCategoryBudgets(
      uid,
      setCategoryBudgets,
      handleSubscriptionError
    );
  }, [uid, handleSubscriptionError]);

  // Subscribe to split-bill history
  useEffect(() => {
    if (!uid) {
      setSplits([]);
      return;
    }
    return financeRepository.subscribeSplits(
      uid,
      setSplits,
      handleSubscriptionError
    );
  }, [uid, handleSubscriptionError]);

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
      setPersonalBudgetState,
      handleSubscriptionError
    );
  }, [uid, month, year, handleSubscriptionError]);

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
        setExpenses,
        handleSubscriptionError
      );
    }
    if (activeSpace === SpaceType.FAMILY && activeFamilyId) {
      return budgetRepository.subscribeFamilyExpenses(
        activeFamilyId,
        month,
        year,
        setExpenses,
        handleSubscriptionError
      );
    }
    setExpenses([]);
    return undefined;
  }, [uid, activeFamilyId, activeSpace, month, year, handleSubscriptionError]);

  // Keep family expenses synced for the Family section even when viewing Personal space
  useEffect(() => {
    if (!uid || !activeFamilyId) {
      setFamilyExpensesState([]);
      return undefined;
    }
    if (activeSpace === SpaceType.FAMILY) {
      return undefined;
    }
    return budgetRepository.subscribeFamilyExpenses(
      activeFamilyId,
      month,
      year,
      setFamilyExpensesState,
      handleSubscriptionError
    );
  }, [uid, activeFamilyId, activeSpace, month, year, handleSubscriptionError]);

  const familyExpenses =
    activeSpace === SpaceType.FAMILY ? expenses : familyExpensesState;

  // Auto-backfill current member's profile snapshot in family doc if missing or outdated
  useEffect(() => {
    if (!uid || !family || !profile || !family.members.includes(uid)) return;
    const normalized = normalizeMemberProfile({
      name: profile.name,
      username: profile.username,
      emoji: profile.emoji,
    });
    const existingEntry = family.memberProfiles?.[uid];
    if (
      !existingEntry ||
      existingEntry.name !== normalized.name ||
      (existingEntry.username ?? '') !== (normalized.username ?? '') ||
      existingEntry.emoji !== normalized.emoji
    ) {
      void budgetRepository
        .syncMemberProfile(family.id, uid, normalized)
        .catch((err) => console.warn('Member profile sync skipped:', err));
    }
  }, [uid, family, profile]);

  const currentBudget = useMemo(() => {
    if (!uid) return 0;
    if (activeSpace === SpaceType.PERSONAL) return personalBudget;
    if (activeSpace === SpaceType.FAMILY && family) return family.monthlyBudget;
    return 0;
  }, [uid, family, activeSpace, personalBudget]);

  // Compute previous month's unused budget once per space/month change when rollover is enabled
  useEffect(() => {
    if (!rolloverEnabled || !uid) {
      setRolloverAmount(0);
      return;
    }
    const targetId = activeSpace === SpaceType.FAMILY ? family?.id : uid;
    if (!targetId) {
      setRolloverAmount(0);
      return;
    }
    const prevDate = new Date(year, month - 2, 1);
    const prevMonth = prevDate.getMonth() + 1;
    const prevYear = prevDate.getFullYear();
    let cancelled = false;
    (async () => {
      try {
        const [prevExpenses, prevLimit] = await Promise.all([
          budgetRepository.fetchExpensesForMonth(
            activeSpace,
            targetId,
            prevMonth,
            prevYear
          ),
          activeSpace === SpaceType.PERSONAL
            ? budgetRepository.fetchPersonalBudget(uid, prevMonth, prevYear)
            : Promise.resolve(family?.monthlyBudget ?? 0),
        ]);
        if (cancelled) return;
        const prevSpent = sumAmounts(prevExpenses.map((e) => e.amount));
        setRolloverAmount(
          prevLimit > 0 ? Math.max(subtractAmounts(prevLimit, prevSpent), 0) : 0
        );
      } catch {
        if (!cancelled) setRolloverAmount(0);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [rolloverEnabled, uid, activeSpace, family?.id, family?.monthlyBudget, month, year]);

  const effectiveBudget =
    currentBudget > 0 && rolloverEnabled
      ? addAmounts(currentBudget, rolloverAmount)
      : currentBudget;

  const totalSpent = useMemo(
    () => sumAmounts(expenses.map((item) => item.amount)),
    [expenses]
  );

  const totalIncome = useMemo(
    () => sumAmounts(incomes.map((item) => item.amount)),
    [incomes]
  );

  const netCashflow = useMemo(
    () => subtractAmounts(totalIncome, totalSpent),
    [totalIncome, totalSpent]
  );

  const savingsRate = useMemo(() => {
    if (totalIncome <= 0) return null;
    return Math.round((netCashflow / totalIncome) * 100);
  }, [totalIncome, netCashflow]);

  const remaining = useMemo(
    () => subtractAmounts(effectiveBudget, totalSpent),
    [effectiveBudget, totalSpent]
  );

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
    if (toastTimer.current) {
      window.clearTimeout(toastTimer.current);
      toastTimer.current = null;
    }
    setFamilySkipped(false);
    setActiveSpace(SpaceType.PERSONAL);
    setPendingCategoryFilter(null);
    setPendingPlannerTab(null);
    setRolloverAmount(0);
    setToast(null);
    setPrivacyMode(false);
    setRolloverEnabled(false);
    setAlertRules({ ...DEFAULT_ALERT_RULES });
    await authRepository.signOut();
  }, []);

  const skipFamily = useCallback(() => {
    setFamilySkipped(true);
  }, []);

  const checkUsernameAvailable = useCallback(
    async (username: string) => {
      return authRepository.checkUsernameAvailable(username, uid ?? undefined);
    },
    [uid]
  );

  const saveProfileSetup = useCallback(
    async (input: {
      name: string;
      username: string;
      emoji: string;
      photoUrl: string;
    }) => {
      if (!uid) return;
      const saved = await authRepository.saveUserProfileSetup({
        uid,
        name: input.name,
        username: input.username,
        emoji: input.emoji,
        photoUrl: input.photoUrl,
        previousUsername: profile?.username,
      });

      setProfile((prev) => (prev ? { ...prev, ...saved } : prev));
      setMemberPublicProfiles((prev) => ({
        ...prev,
        [uid]: {
          uid,
          name: saved.name,
          username: saved.username,
          emoji: saved.emoji,
          photoUrl: saved.photoUrl,
          updatedAt: Date.now(),
        },
      }));

      if (activeFamilyId) {
        await budgetRepository
          .syncMemberProfile(activeFamilyId, uid, {
            name: saved.name,
            username: saved.username,
            emoji: saved.emoji,
          })
          .catch((err) => console.warn('Family member snapshot update skipped:', err));
      }
    },
    [uid, profile?.username, activeFamilyId]
  );

  const createFamily = useCallback(
    async (name: string, budget: number) => {
      if (!uid) return null;
      const created = await budgetRepository.createFamily(uid, name, budget, {
        name: profile?.name || firebaseUser?.displayName || 'Member',
        username: profile?.username,
        emoji: profile?.emoji || 'avatar:family',
      });
      setFamilySkipped(false);
      setFamily(created);
      setProfile((prev) =>
        prev ? { ...prev, familyId: created.id, pendingFamilyId: '' } : prev
      );
      setActiveSpace(SpaceType.FAMILY);
      return created;
    },
    [uid, profile, firebaseUser]
  );

  const requestJoinFamily = useCallback(
    async (code: string): Promise<RequestJoinOutcome> => {
      if (!uid) return { status: 'not_found' };
      const outcome = await budgetRepository.requestJoinFamily({
        uid,
        familyId: code,
        name: profile?.name || firebaseUser?.displayName || 'Member',
        username: profile?.username || '',
        emoji: profile?.emoji || 'avatar:family',
        photoUrl: profile?.photoUrl || '',
      });
      if (outcome.status === 'already_member') {
        setFamilySkipped(false);
        setFamily(outcome.family);
        setProfile((prev) =>
          prev ? { ...prev, familyId: outcome.family.id, pendingFamilyId: '' } : prev
        );
        setActiveSpace(SpaceType.FAMILY);
      } else if (
        outcome.status === 'requested' ||
        outcome.status === 'already_requested'
      ) {
        setProfile((prev) =>
          prev ? { ...prev, pendingFamilyId: outcome.familyId } : prev
        );
      }
      return outcome;
    },
    [uid, profile, firebaseUser]
  );

  const cancelJoinRequest = useCallback(
    async (targetFamilyId: string) => {
      if (!uid) return;
      await budgetRepository.cancelJoinRequest(targetFamilyId, uid);
      setProfile((prev) => (prev ? { ...prev, pendingFamilyId: '' } : prev));
      showToast('Join request cancelled', 'info');
    },
    [uid, showToast]
  );

  const approveJoinRequest = useCallback(
    async (request: FamilyJoinRequest) => {
      if (!activeFamilyId || !isFamilyAdmin) return;
      await budgetRepository.approveJoinRequest(activeFamilyId, request);
      showToast(`Approved ${request.name} to join`);
    },
    [activeFamilyId, isFamilyAdmin, showToast]
  );

  const rejectJoinRequest = useCallback(
    async (requestUid: string) => {
      if (!activeFamilyId || !isFamilyAdmin) return;
      await budgetRepository.rejectJoinRequest(activeFamilyId, requestUid);
      showToast('Join request declined', 'info');
    },
    [activeFamilyId, isFamilyAdmin, showToast]
  );

  const addMemberByIdentifier = useCallback(
    async (identifier: string): Promise<{ ok: boolean; message: string }> => {
      if (!activeFamilyId || !isFamilyAdmin) {
        return { ok: false, message: 'Only a family admin can add members.' };
      }
      const target = await authRepository.lookupUserByIdentifier(identifier);
      if (!target) {
        return {
          ok: false,
          message: 'No Vaulto user found with that username or User ID.',
        };
      }
      const status = await budgetRepository.addMemberDirectly(activeFamilyId, target);
      if (status === 'already_member') {
        return {
          ok: false,
          message: `${target.name} (@${target.username}) is already in this family.`,
        };
      }
      if (status === 'full') {
        return {
          ok: false,
          message: 'Family group has reached the maximum of 20 members.',
        };
      }
      setMemberPublicProfiles((prev) => ({ ...prev, [target.uid]: target }));
      return {
        ok: true,
        message: `Added ${target.name} (@${target.username}) to the family!`,
      };
    },
    [activeFamilyId, isFamilyAdmin]
  );

  const removeFamilyMember = useCallback(
    async (targetUid: string) => {
      if (!activeFamilyId || !isFamilyAdmin) return;
      await budgetRepository.removeMember(activeFamilyId, targetUid);
      showToast('Member removed from family', 'info');
    },
    [activeFamilyId, isFamilyAdmin, showToast]
  );

  const promoteToAdmin = useCallback(
    async (targetUid: string) => {
      if (!activeFamilyId || !family || !isFamilyAdmin) return;
      if (!family.members.includes(targetUid)) return;
      if (family.admins.includes(targetUid)) return;
      await budgetRepository.updateFamilyAdmins(activeFamilyId, [
        ...family.admins,
        targetUid,
      ]);
      showToast('Member promoted to Admin');
    },
    [activeFamilyId, family, isFamilyAdmin, showToast]
  );

  const removeAdminRole = useCallback(
    async (targetUid: string) => {
      if (!activeFamilyId || !family || !isFamilyAdmin) return;
      const next = family.admins.filter((a) => a !== targetUid);
      if (next.length === 0) {
        showToast('At least one Admin is required in the family', 'warning');
        return;
      }
      await budgetRepository.updateFamilyAdmins(activeFamilyId, next);
      showToast('Admin role removed', 'info');
    },
    [activeFamilyId, family, isFamilyAdmin, showToast]
  );

  const switchPrimaryAdmin = useCallback(
    async (targetUid: string) => {
      if (!activeFamilyId || !family || !isFamilyAdmin) return;
      if (!family.members.includes(targetUid)) return;
      await budgetRepository.updateFamilyAdmins(activeFamilyId, [targetUid]);
      showToast('Primary Admin switched');
    },
    [activeFamilyId, family, isFamilyAdmin, showToast]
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
    setProfile((prev) =>
      prev ? { ...prev, familyId: '', pendingFamilyId: '' } : prev
    );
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
      spentAt?: number,
      paymentMethod?: PaymentMethod
    ) => {
      if (!uid) return;
      if (activeSpace === SpaceType.FAMILY && !activeFamilyId) {
        throw new Error('Join or create a family space before adding a family expense.');
      }
      const safeSpentAt =
        typeof spentAt === 'number' && Number.isFinite(spentAt) && spentAt > 0
          ? sanitizeEpochMs(spentAt)
          : undefined;
      const d = safeSpentAt ? new Date(safeSpentAt) : null;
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
        spentAt: safeSpentAt,
        paymentMethod,
      });
    },
    [uid, activeFamilyId, activeSpace, profile, firebaseUser, month, year]
  );

  const addSplitExpensesBatch = useCallback(
    async (
      lines: readonly {
        category: Category;
        amount: number;
        note: string;
      }[],
      spentAt?: number,
      paymentMethod?: PaymentMethod
    ) => {
      if (!uid || lines.length === 0) return;
      if (activeSpace === SpaceType.FAMILY && !activeFamilyId) {
        throw new Error('Join or create a family space before adding a family expense.');
      }
      const safeSpentAt =
        typeof spentAt === 'number' && Number.isFinite(spentAt) && spentAt > 0
          ? sanitizeEpochMs(spentAt)
          : undefined;
      const d = safeSpentAt ? new Date(safeSpentAt) : null;
      const targetMonth = d ? d.getMonth() + 1 : month;
      const targetYear = d ? d.getFullYear() : year;
      const userName = profile?.name || firebaseUser?.displayName || 'Member';
      const userEmoji = profile?.emoji || 'avatar:family';

      await budgetRepository.addExpensesBatch(
        lines.map((line) => ({
          spaceType: activeSpace,
          familyId: activeSpace === SpaceType.FAMILY ? activeFamilyId : '',
          userId: uid,
          userName,
          userEmoji,
          categoryId: line.category.id,
          categoryName: line.category.name,
          categoryEmoji: line.category.emoji,
          amount: line.amount,
          note: line.note.trim().slice(0, 100),
          month: targetMonth,
          year: targetYear,
          spentAt: safeSpentAt,
          paymentMethod,
        }))
      );
    },
    [uid, activeFamilyId, activeSpace, profile, firebaseUser, month, year]
  );

  const updateExpense = useCallback(
    async (
      expense: Expense,
      category: Category,
      amount: number,
      note: string,
      spentAt: number,
      paymentMethod?: PaymentMethod
    ) => {
      const safeSpentAt = sanitizeEpochMs(spentAt);
      const d = new Date(safeSpentAt);
      await budgetRepository.updateExpense(expense.id, {
        categoryId: category.id,
        categoryName: category.name,
        categoryEmoji: category.emoji,
        amount,
        note: note.trim(),
        month: d.getMonth() + 1,
        year: d.getFullYear(),
        spentAt: safeSpentAt,
        paymentMethod,
      });
      showToast('Expense updated');
    },
    [showToast]
  );

  const deleteExpense = useCallback(
    async (id: string) => {
      const target =
        expenses.find((e) => e.id === id) ??
        familyExpenses.find((e) => e.id === id);
      await budgetRepository.deleteExpense(id);
      if (target) {
        showToast('Expense removed', 'info', {
          label: 'Undo',
          onAction: () => {
            void budgetRepository
              .addExpense({
                spaceType: target.spaceType,
                familyId: target.familyId,
                userId: target.userId,
                userName: target.userName,
                userEmoji: target.userEmoji,
                categoryId: target.categoryId,
                categoryName: target.categoryName,
                categoryEmoji: target.categoryEmoji,
                amount: target.amount,
                note: target.note,
                month: target.month,
                year: target.year,
                spentAt: target.date,
                paymentMethod: target.paymentMethod,
              })
              .then(() => showToast('Expense restored'))
              .catch((err) =>
                showToast(
                  formatFirestoreActionError(err, 'Could not restore expense.'),
                  'warning'
                )
              );
          },
        });
      } else {
        showToast('Expense removed', 'info');
      }
    },
    [expenses, familyExpenses, showToast]
  );

  const addCustomCategory = useCallback(
    async (name: string, emoji: string) => {
      if (!uid) return null;
      return budgetRepository.addCustomCategory(uid, name, emoji);
    },
    [uid]
  );

  const deleteCustomCategory = useCallback(
    async (categoryId: string) => {
      if (!uid) return;
      await budgetRepository.deleteCustomCategory(uid, categoryId);
      showToast('Custom category deleted', 'info');
    },
    [uid, showToast]
  );

  const updateEmoji = useCallback(
    async (emoji: string) => {
      if (!uid || !profile) return;
      if (profile.username) {
        await saveProfileSetup({
          name: profile.name,
          username: profile.username,
          emoji,
          photoUrl: '',
        });
        return;
      }
      const previous = profile;
      setProfile({ ...profile, emoji, photoUrl: '' });
      try {
        await authRepository.updateEmoji(uid, emoji);
      } catch (err) {
        setProfile(previous);
        throw err;
      }
    },
    [uid, profile, saveProfileSetup]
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
      if (reminderBusyRef.current.has(reminder.id)) return;
      reminderBusyRef.current.add(reminder.id);
      try {
        const nowDate = new Date();
        const patch = buildReminderPaidTogglePatch(reminder, nowDate);

        if (!patch.nextIsPaid) {
          await plannerRepository.setReminderOccurrenceState(uid, reminder.id, {
            lastPaidMonth: patch.lastPaidMonth,
            paidOccurrenceKeys: patch.paidOccurrenceKeys,
            skippedOccurrenceKeys: patch.skippedOccurrenceKeys,
            completed: patch.completed,
          });
          showToast(
            reminder.frequency === 'ONCE' ? 'Reopened reminder' : 'Marked as unpaid',
            'info'
          );
          return;
        }

        if (markAsExpense && activeSpace === SpaceType.FAMILY && !activeFamilyId) {
          throw new Error('Join or create a family space before logging a family expense.');
        }

        await plannerRepository.setReminderOccurrenceState(uid, reminder.id, {
          lastPaidMonth: patch.lastPaidMonth,
          paidOccurrenceKeys: patch.paidOccurrenceKeys,
          skippedOccurrenceKeys: patch.skippedOccurrenceKeys,
          completed: patch.completed,
        });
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
            note: `${reminder.title} (Bill)`.slice(0, 100),
            month: patch.dueDate.month,
            year: patch.dueDate.year,
          });
          showToast('Paid and logged as expense');
        } else {
          showToast(reminder.frequency === 'ONCE' ? 'Marked completed' : 'Marked as paid');
        }
      } finally {
        reminderBusyRef.current.delete(reminder.id);
      }
    },
    [uid, categories, activeSpace, activeFamilyId, profile, firebaseUser, showToast]
  );

  const deleteReminder = useCallback(
    async (reminderId: string) => {
      if (!uid) return;
      await plannerRepository.deleteReminder(uid, reminderId);
      showToast('Reminder deleted', 'info');
    },
    [uid, showToast]
  );

  const updateReminder = useCallback(
    async (
      reminderId: string,
      input: {
        title: string;
        amount: number;
        dueDay: number;
        frequency: ReminderFrequency;
        categoryName: string;
        categoryEmoji: string;
        note: string;
      }
    ) => {
      if (!uid) return;
      await plannerRepository.updateReminder(uid, reminderId, input);
      showToast('Reminder updated');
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

  const updatePlan = useCallback(
    async (
      planId: string,
      input: {
        title: string;
        targetAmount: number;
        savedAmount: number;
        monthlySave: number;
        priority: PlanPriority;
        targetDate: string;
        categoryName: string;
        categoryEmoji: string;
        note: string;
      }
    ) => {
      if (!uid) return;
      await plannerRepository.updatePlan(uid, planId, input);
      showToast('Plan updated');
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
      if (!uid || plan.purchased) return;
      if (planBusyRef.current.has(plan.id)) return;
      if (logExpense && activeSpace === SpaceType.FAMILY && !activeFamilyId) {
        throw new Error('Join or create a family space before logging a family expense.');
      }
      planBusyRef.current.add(plan.id);
      try {
        const exceedsMax = logExpense && plan.targetAmount > MAX_EXPENSE_AMOUNT;
        await plannerRepository.markPlanPurchased(
          uid,
          plan.id,
          true,
          plan.targetAmount
        );
        if (logExpense && exceedsMax) {
          showToast(
            `${plan.title} marked purchased. Expense not logged because amount exceeds ₹${MAX_EXPENSE_AMOUNT.toLocaleString('en-IN')}.`,
            'warning'
          );
        } else if (logExpense) {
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
            amount: plan.targetAmount,
            note: `${plan.title} (Planned Buy)`.slice(0, 100),
            month,
            year,
          });
          showToast(`Purchased and logged ${plan.title}`);
        } else {
          showToast(`${plan.title} marked purchased`);
        }
      } finally {
        planBusyRef.current.delete(plan.id);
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

  // ─── SAVINGS VAULTS HANDLERS ─────────────────────────────────────────────

  const addVault = useCallback(
    async (input: {
      title: string;
      targetAmount: number;
      currentAmount: number;
      monthlyTarget: number;
      categoryEmoji: string;
      accentColor: string;
      spaceType: SpaceType;
      targetDate: string;
      locked: boolean;
      note: string;
    }) => {
      if (!uid) return;
      await plannerRepository.addVault(uid, input);
      showToast('Savings vault created');
    },
    [uid, showToast]
  );

  const updateVault = useCallback(
    async (
      vaultId: string,
      input: {
        title: string;
        targetAmount: number;
        monthlyTarget: number;
        categoryEmoji: string;
        accentColor: string;
        spaceType: SpaceType;
        targetDate: string;
        locked: boolean;
        note: string;
      }
    ) => {
      if (!uid) return;
      await plannerRepository.updateVault(uid, vaultId, input);
      showToast('Vault updated');
    },
    [uid, showToast]
  );

  const transactVault = useCallback(
    async (
      vault: SavingsVault,
      input: {
        type: VaultActivityType;
        amount: number;
        note?: string;
        alsoLogExpense?: boolean;
      }
    ) => {
      if (!uid) return;
      if (vaultBusyRef.current.has(vault.id)) return;
      const shouldLogExpense =
        input.type === 'DEPOSIT' && Boolean(input.alsoLogExpense);
      if (
        shouldLogExpense &&
        vault.spaceType === SpaceType.FAMILY &&
        !activeFamilyId
      ) {
        throw new Error(
          'Join or create a family space before logging a family vault deposit.'
        );
      }
      vaultBusyRef.current.add(vault.id);
      try {
        const result = applyVaultTransaction(vault, {
          id: generateId(),
          type: input.type,
          amount: input.amount,
          note: input.note,
          createdAt: Date.now(),
        });
        await plannerRepository.transactVault(
          uid,
          vault.id,
          result.nextAmount,
          result.nextActivity
        );

        if (shouldLogExpense) {
          if (input.amount > MAX_EXPENSE_AMOUNT) {
            showToast(
              `Added to ${vault.title}. Expense not logged (exceeds ₹${MAX_EXPENSE_AMOUNT.toLocaleString('en-IN')}).`,
              'warning'
            );
          } else {
            const matchedCat =
              categories.find((c) => c.emoji === vault.categoryEmoji) ??
              categories.find((c) => c.id === 'other') ??
              categories[0];
            await budgetRepository.addExpense({
              spaceType: vault.spaceType,
              familyId: vault.spaceType === SpaceType.FAMILY ? activeFamilyId : '',
              userId: uid,
              userName: profile?.name || firebaseUser?.displayName || 'Member',
              userEmoji: profile?.emoji || 'avatar:family',
              categoryId: matchedCat?.id || 'other',
              categoryName: matchedCat?.name || 'Other',
              categoryEmoji: vault.categoryEmoji || matchedCat?.emoji || 'icon:tag',
              amount: input.amount,
              note: `${vault.title} (Vault Deposit)`.slice(0, 100),
              month,
              year,
            });
            showToast(`Added to ${vault.title} & logged expense`);
          }
        } else if (input.type === 'DEPOSIT') {
          if (result.nextAmount >= vault.targetAmount) {
            showToast(`${vault.title} goal reached!`);
          } else {
            showToast(`Added to ${vault.title}`);
          }
        } else {
          showToast(`Withdrew from ${vault.title}`, 'info');
        }
      } finally {
        vaultBusyRef.current.delete(vault.id);
      }
    },
    [
      uid,
      activeFamilyId,
      categories,
      profile,
      firebaseUser,
      month,
      year,
      showToast,
    ]
  );

  const deleteVault = useCallback(
    async (vaultId: string) => {
      if (!uid) return;
      await plannerRepository.deleteVault(uid, vaultId);
      showToast('Vault removed', 'info');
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
      const safeReceivedAt = sanitizeEpochMs(input.receivedAt);
      const d = new Date(safeReceivedAt);
      await financeRepository.addIncome(uid, {
        ...input,
        receivedAt: safeReceivedAt,
        month: d.getMonth() + 1,
        year: d.getFullYear(),
      });
      showToast('Income logged');
    },
    [uid, showToast]
  );

  const updateIncome = useCallback(
    async (
      incomeId: string,
      input: {
        title: string;
        amount: number;
        source: IncomeSource;
        receivedAt: number;
        note: string;
      }
    ) => {
      if (!uid) return;
      const safeReceivedAt = sanitizeEpochMs(input.receivedAt);
      const d = new Date(safeReceivedAt);
      await financeRepository.updateIncome(uid, incomeId, {
        ...input,
        receivedAt: safeReceivedAt,
        month: d.getMonth() + 1,
        year: d.getFullYear(),
      });
      showToast('Income updated');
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

  // ─── NET WORTH HANDLERS ──────────────────────────────────────────────────

  const addNetWorthItem = useCallback(
    async (input: {
      kind: NetWorthKind;
      category: NetWorthCategory;
      title: string;
      amount: number;
      institution: string;
      note: string;
    }) => {
      if (!uid) return;
      await financeRepository.addNetWorthItem(uid, input);
      showToast(input.kind === 'ASSET' ? 'Asset added' : 'Liability added');
    },
    [uid, showToast]
  );

  const updateNetWorthItem = useCallback(
    async (
      itemId: string,
      input: {
        kind: NetWorthKind;
        category: NetWorthCategory;
        title: string;
        amount: number;
        institution: string;
        note: string;
      }
    ) => {
      if (!uid) return;
      await financeRepository.updateNetWorthItem(uid, itemId, input);
      showToast('Balance updated');
    },
    [uid, showToast]
  );

  const syncVaultsToNetWorth = useCallback(async () => {
    if (!uid) return;
    const totalVaulted = sumAmounts(vaults.map((v) => v.currentAmount));
    const existing = netWorthItems.find((i) => i.id === SYNCED_VAULTS_ITEM_ID);
    const payload = {
      kind: 'ASSET' as const,
      category: 'SAVINGS_VAULTS' as const,
      title: 'Savings Vaults Total',
      amount: totalVaulted,
      institution: 'Vaulto Buckets',
      note: `Synced from ${vaults.length} ${vaults.length === 1 ? 'vault' : 'vaults'}`,
    };
    if (existing) {
      await financeRepository.updateNetWorthItem(uid, SYNCED_VAULTS_ITEM_ID, payload);
      showToast('Synced latest Savings Vaults total');
    } else {
      await financeRepository.addNetWorthItem(uid, {
        id: SYNCED_VAULTS_ITEM_ID,
        ...payload,
      });
      showToast('Savings Vaults added to Net Worth');
    }
  }, [uid, vaults, netWorthItems, showToast]);

  const deleteNetWorthItem = useCallback(
    async (itemId: string) => {
      if (!uid) return;
      await financeRepository.deleteNetWorthItem(uid, itemId);
      showToast('Item removed', 'info');
    },
    [uid, showToast]
  );

  // ─── TEMPLATES, TRIPS & RECEIPTS HANDLERS ────────────────────────────────

  const addTemplate = useCallback(
    async (input: {
      label: string;
      categoryId: string;
      categoryName: string;
      categoryEmoji: string;
      amount: number;
      note: string;
      paymentMethod: PaymentMethod;
    }) => {
      if (!uid) return;
      await extrasRepository.addTemplate(uid, input);
      showToast(`Saved template "${input.label.trim()}"`);
    },
    [uid, showToast]
  );

  const deleteTemplate = useCallback(
    async (templateId: string) => {
      if (!uid) return;
      await extrasRepository.deleteTemplate(uid, templateId);
      showToast('Template removed', 'info');
    },
    [uid, showToast]
  );

  const addTrip = useCallback(
    async (input: {
      title: string;
      budget: number;
      startDate: string;
      endDate: string;
      emoji: string;
      accentColor: string;
      note: string;
    }) => {
      if (!uid) return;
      await extrasRepository.addTrip(uid, input);
      showToast('Trip budget created');
    },
    [uid, showToast]
  );

  const updateTrip = useCallback(
    async (
      tripId: string,
      input: {
        title: string;
        budget: number;
        startDate: string;
        endDate: string;
        emoji: string;
        accentColor: string;
        note: string;
      }
    ) => {
      if (!uid) return;
      await extrasRepository.updateTrip(uid, tripId, input);
      showToast('Trip updated');
    },
    [uid, showToast]
  );

  const addTripItem = useCallback(
    async (
      trip: TripBudget,
      item: { title: string; amount: number; categoryName: string; date?: number }
    ) => {
      if (!uid) return;
      if (trip.items.length >= MAX_TRIP_ITEMS) {
        throw new Error(`Maximum ${MAX_TRIP_ITEMS} items allowed per trip.`);
      }
      const nextItems = [
        {
          id: generateId(),
          title: item.title.trim().slice(0, 40) || 'Expense',
          amount: item.amount,
          categoryName: item.categoryName.trim().slice(0, 30) || 'Other',
          date: item.date ?? Date.now(),
        },
        ...trip.items,
      ];
      await extrasRepository.updateTripItems(uid, trip.id, nextItems);
      showToast('Added to trip');
    },
    [uid, showToast]
  );

  const deleteTripItem = useCallback(
    async (trip: TripBudget, itemId: string) => {
      if (!uid) return;
      const nextItems = trip.items.filter((i) => i.id !== itemId);
      await extrasRepository.updateTripItems(uid, trip.id, nextItems);
      showToast('Trip item removed', 'info');
    },
    [uid, showToast]
  );

  const deleteTrip = useCallback(
    async (tripId: string) => {
      if (!uid) return;
      await extrasRepository.deleteTrip(uid, tripId);
      showToast('Trip removed', 'info');
    },
    [uid, showToast]
  );

  const addReceipt = useCallback(
    async (input: {
      id?: string;
      title: string;
      merchant: string;
      amount: number;
      purchaseDate: string;
      warrantyMonths: number;
      categoryName: string;
      note: string;
      hasLocalPhoto: boolean;
    }) => {
      if (!uid) return undefined;
      const id = await extrasRepository.addReceipt(uid, input);
      showToast('Receipt saved');
      return id;
    },
    [uid, showToast]
  );

  const updateReceipt = useCallback(
    async (
      receiptId: string,
      input: {
        title: string;
        merchant: string;
        amount: number;
        purchaseDate: string;
        warrantyMonths: number;
        categoryName: string;
        note: string;
        hasLocalPhoto: boolean;
      }
    ) => {
      if (!uid) return;
      await extrasRepository.updateReceipt(uid, receiptId, input);
      showToast('Receipt updated');
    },
    [uid, showToast]
  );

  const deleteReceipt = useCallback(
    async (receiptId: string) => {
      if (!uid) return;
      await extrasRepository.deleteReceipt(uid, receiptId);
      await deleteReceiptPhotoLocal(uid, receiptId);
      showToast('Receipt deleted', 'info');
    },
    [uid, showToast]
  );

  const value = useMemo<VaultoContextValue>(
    () => ({
      firebaseUser,
      profile,
      family,
      isFamilyAdmin,
      joinRequests,
      memberPublicProfiles,
      authLoading,
      familyLoading,
      familySkipped,
      activeSpace,
      month,
      year,
      darkMode,
      toggleDarkMode,
      privacyMode,
      togglePrivacyMode,
      pendingCategoryFilter,
      setPendingCategoryFilter,
      pendingPlannerTab,
      setPendingPlannerTab,
      categories,
      expenses,
      familyExpenses,
      reminders,
      plans,
      vaults,
      netWorthItems,
      templates,
      trips,
      receipts,
      alertRules,
      updateAlertRules,
      incomes,
      totalIncome,
      netCashflow,
      savingsRate,
      categoryBudgets,
      splits,
      totalSpent,
      currentBudget,
      effectiveBudget,
      rolloverEnabled,
      rolloverAmount,
      toggleRollover,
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
      checkUsernameAvailable,
      saveProfileSetup,
      createFamily,
      requestJoinFamily,
      cancelJoinRequest,
      approveJoinRequest,
      rejectJoinRequest,
      addMemberByIdentifier,
      removeFamilyMember,
      promoteToAdmin,
      removeAdminRole,
      switchPrimaryAdmin,
      renameFamily,
      leaveFamily,
      updateFamilyBudget,
      setPersonalBudget,
      addExpense,
      addSplitExpensesBatch,
      updateExpense,
      deleteExpense,
      addCustomCategory,
      deleteCustomCategory,
      updateEmoji,
      addReminder,
      updateReminder,
      toggleReminderPaid,
      deleteReminder,
      addPlan,
      updatePlan,
      contributePlan,
      purchasePlan,
      deletePlan,
      addVault,
      updateVault,
      transactVault,
      deleteVault,
      addIncome,
      updateIncome,
      deleteIncome,
      setCategoryBudget,
      deleteCategoryBudget,
      addSplit,
      toggleSplitParticipant,
      deleteSplit,
      addNetWorthItem,
      updateNetWorthItem,
      syncVaultsToNetWorth,
      deleteNetWorthItem,
      addTemplate,
      deleteTemplate,
      addTrip,
      updateTrip,
      addTripItem,
      deleteTripItem,
      deleteTrip,
      addReceipt,
      updateReceipt,
      deleteReceipt,
    }),
    [
      firebaseUser,
      profile,
      family,
      isFamilyAdmin,
      joinRequests,
      memberPublicProfiles,
      authLoading,
      familyLoading,
      familySkipped,
      activeSpace,
      month,
      year,
      darkMode,
      toggleDarkMode,
      privacyMode,
      togglePrivacyMode,
      pendingCategoryFilter,
      pendingPlannerTab,
      categories,
      expenses,
      familyExpenses,
      reminders,
      plans,
      vaults,
      netWorthItems,
      templates,
      trips,
      receipts,
      alertRules,
      updateAlertRules,
      incomes,
      totalIncome,
      netCashflow,
      savingsRate,
      categoryBudgets,
      splits,
      totalSpent,
      currentBudget,
      effectiveBudget,
      rolloverEnabled,
      rolloverAmount,
      toggleRollover,
      personalBudget,
      remaining,
      dailyAverage,
      toast,
      showToast,
      dismissToast,
      setMonth,
      signInWithGoogle,
      signOut,
      skipFamily,
      checkUsernameAvailable,
      saveProfileSetup,
      createFamily,
      requestJoinFamily,
      cancelJoinRequest,
      approveJoinRequest,
      rejectJoinRequest,
      addMemberByIdentifier,
      removeFamilyMember,
      promoteToAdmin,
      removeAdminRole,
      switchPrimaryAdmin,
      renameFamily,
      leaveFamily,
      updateFamilyBudget,
      setPersonalBudget,
      addExpense,
      addSplitExpensesBatch,
      updateExpense,
      deleteExpense,
      addCustomCategory,
      deleteCustomCategory,
      updateEmoji,
      addReminder,
      updateReminder,
      toggleReminderPaid,
      deleteReminder,
      addPlan,
      updatePlan,
      contributePlan,
      purchasePlan,
      deletePlan,
      addVault,
      updateVault,
      transactVault,
      deleteVault,
      addIncome,
      updateIncome,
      deleteIncome,
      setCategoryBudget,
      deleteCategoryBudget,
      addSplit,
      toggleSplitParticipant,
      deleteSplit,
      addNetWorthItem,
      updateNetWorthItem,
      syncVaultsToNetWorth,
      deleteNetWorthItem,
      addTemplate,
      deleteTemplate,
      addTrip,
      updateTrip,
      addTripItem,
      deleteTripItem,
      deleteTrip,
      addReceipt,
      updateReceipt,
      deleteReceipt,
    ]
  );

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
