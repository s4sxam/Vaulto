export enum SpaceType {
  FAMILY = 'FAMILY',
  PERSONAL = 'PERSONAL',
}

export type ReminderFrequency = 'MONTHLY' | 'WEEKLY' | 'ONCE';
export type PlanPriority = 'HIGH' | 'MEDIUM' | 'LOW';
export type IncomeSource =
  | 'SALARY'
  | 'FREELANCE'
  | 'BUSINESS'
  | 'REFUND'
  | 'GIFT'
  | 'OTHER';
export type PaymentMethod = 'UPI' | 'CASH' | 'CARD' | 'BANK';

export interface FamilyMemberProfile {
  name: string;
  username?: string;
  emoji: string;
}

export interface UserProfile {
  uid: string;
  name: string;
  username: string;
  email: string;
  photoUrl: string;
  familyId: string;
  pendingFamilyId: string;
  emoji: string;
  profileCompleted: boolean;
  createdAt: number;
}

export interface PublicProfile {
  uid: string;
  name: string;
  username: string;
  emoji: string;
  photoUrl: string;
  updatedAt: number;
}

export interface FamilyGroup {
  id: string;
  name: string;
  createdBy: string;
  admins: string[];
  members: string[];
  memberProfiles?: Record<string, FamilyMemberProfile>;
  monthlyBudget: number;
  createdAt: number;
}

export interface FamilyJoinRequest {
  uid: string;
  familyId: string;
  name: string;
  username: string;
  emoji: string;
  photoUrl?: string;
  status: 'PENDING';
  createdAt: number;
}

export interface Category {
  id: string;
  name: string;
  emoji: string;
  colorHex: string;
  isDefault: boolean;
}

export interface Expense {
  id: string;
  spaceType: SpaceType;
  familyId: string;
  userId: string;
  userName: string;
  userEmoji: string;
  categoryId: string;
  categoryName: string;
  categoryEmoji: string;
  amount: number;
  note: string;
  month: number; // 1-12
  year: number;
  date: number; // epoch ms (spentAt if set, else createdAt)
  paymentMethod?: PaymentMethod;
}

export interface Budget {
  id: string; // "${uid}_${month}_${year}" for personal
  spaceType: SpaceType;
  month: number;
  year: number;
  amount: number;
}

export interface Reminder {
  id: string;
  title: string;
  amount: number;
  dueDay: number; // 1-31 (for WEEKLY mapped to ISO weekday Mon=1..Sun=7)
  frequency: ReminderFrequency;
  categoryName: string;
  categoryEmoji: string;
  note: string;
  lastPaidMonth: string; // legacy "M-YYYY" or ""
  dueDate?: string; // optional "YYYY-MM-DD" for ONCE reminders
  paidOccurrenceKeys?: string[]; // bounded per-occurrence keys ("M-YYYY", "W-YYYY-MM-DD", "once")
  skippedOccurrenceKeys?: string[]; // bounded skipped occurrence keys
  completed?: boolean; // true when a ONCE reminder is permanently finished
  createdAt: number;
}

export interface FuturePlan {
  id: string;
  title: string;
  targetAmount: number;
  savedAmount: number;
  monthlySave: number;
  priority: PlanPriority;
  targetDate: string; // "YYYY-MM" or ""
  categoryName: string;
  categoryEmoji: string;
  note: string;
  purchased: boolean;
  createdAt: number;
}

export interface Income {
  id: string;
  title: string;
  amount: number;
  source: IncomeSource;
  month: number; // 1-12
  year: number;
  receivedAt: number; // epoch ms
  note: string;
  createdAt: number;
}

export interface CategoryBudget {
  id: string;
  categoryName: string;
  limit: number;
}

export interface SplitParticipant {
  name: string;
  share: number;
  settled: boolean;
}

export interface SplitRecord {
  id: string;
  title: string;
  totalAmount: number;
  paidBy: string;
  participants: SplitParticipant[];
  createdAt: number;
}

export type VaultActivityType = 'DEPOSIT' | 'WITHDRAW';

export interface VaultActivity {
  id: string;
  type: VaultActivityType;
  amount: number;
  note: string;
  createdAt: number;
}

export interface SavingsVault {
  id: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  monthlyTarget: number;
  categoryEmoji: string;
  accentColor: string;
  spaceType: SpaceType;
  targetDate: string; // "YYYY-MM" or ""
  locked: boolean;
  note: string;
  recentActivity: VaultActivity[];
  createdAt: number;
}

export type NetWorthKind = 'ASSET' | 'LIABILITY';

export type NetWorthAssetCategory =
  | 'CASH_BANK'
  | 'INVESTMENTS'
  | 'SAVINGS_VAULTS'
  | 'PROPERTY'
  | 'GOLD_OTHER';

export type NetWorthLiabilityCategory =
  | 'HOME_LOAN'
  | 'CAR_LOAN'
  | 'PERSONAL_LOAN'
  | 'CREDIT_CARD'
  | 'OTHER_DEBT';

export type NetWorthCategory = NetWorthAssetCategory | NetWorthLiabilityCategory;

export interface NetWorthItem {
  id: string;
  kind: NetWorthKind;
  category: NetWorthCategory;
  title: string;
  amount: number;
  institution: string;
  note: string;
  createdAt: number;
  updatedAt: number;
}

export interface ExpenseTemplate {
  id: string;
  label: string;
  categoryId: string;
  categoryName: string;
  categoryEmoji: string;
  amount: number;
  note: string;
  paymentMethod: PaymentMethod;
  createdAt: number;
}

export interface TripItem {
  id: string;
  title: string;
  amount: number;
  categoryName: string;
  date: number; // epoch ms
}

export interface TripBudget {
  id: string;
  title: string;
  budget: number;
  startDate: string; // "YYYY-MM-DD" or ""
  endDate: string; // "YYYY-MM-DD" or ""
  emoji: string;
  accentColor: string;
  note: string;
  items: TripItem[];
  createdAt: number;
}

export interface WarrantyItem {
  id: string;
  title: string;
  merchant: string;
  amount: number;
  purchaseDate: string; // "YYYY-MM-DD"
  warrantyMonths: number; // 0 = no warranty, max 120
  categoryName: string;
  note: string;
  hasLocalPhoto: boolean;
  createdAt: number;
}

export interface SpendingAlertRules {
  largeExpenseThreshold: number; // 0 disables
  monthlyBudgetWarnPct: number; // 50-100, 0 disables
  categoryWarnPct: number; // 50-100, 0 disables
}

export type AppRoute =
  | 'login'
  | 'profile_setup'
  | 'family_setup'
  | 'home'
  | 'family'
  | 'add_expense'
  | 'analytics'
  | 'planner'
  | 'settings'
  | 'tools';
