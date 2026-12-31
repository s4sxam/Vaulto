import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import {
  CategoryBudget,
  Income,
  IncomeSource,
  NetWorthCategory,
  NetWorthItem,
  NetWorthKind,
  SplitParticipant,
  SplitRecord,
} from '../types/models';
import { assertValidAmount, validateAndReconcileSplit } from '../domain/money';
import {
  clampInt,
  clampStr,
  isValidFirestoreId,
  MAX_YEAR,
  MIN_YEAR,
  sanitizeEpochMs,
  sanitizeSplitParticipants,
} from '../utils/firestoreSanitizers';
import { generateId } from '../utils/formatters';

function toEpochMs(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return Date.now();
}

function forwardSnapshotError(
  error: unknown,
  op: OperationType,
  path: string,
  onError?: (err: Error) => void
): void {
  try {
    handleFirestoreError(error, op, path);
  } catch (err) {
    if (onError && err instanceof Error) {
      onError(err);
    } else {
      throw err;
    }
  }
}

const VALID_SOURCES: IncomeSource[] = [
  'SALARY',
  'FREELANCE',
  'BUSINESS',
  'REFUND',
  'GIFT',
  'OTHER',
];

function mapIncome(id: string, data: Record<string, unknown>): Income {
  const source = VALID_SOURCES.includes(data.source as IncomeSource)
    ? (data.source as IncomeSource)
    : 'OTHER';
  return {
    id: typeof data.id === 'string' ? data.id : id,
    title: typeof data.title === 'string' ? data.title : 'Income',
    amount: typeof data.amount === 'number' ? data.amount : 0,
    source,
    month: typeof data.month === 'number' ? data.month : 1,
    year: typeof data.year === 'number' ? data.year : new Date().getFullYear(),
    receivedAt:
      typeof data.receivedAt === 'number' ? data.receivedAt : toEpochMs(data.createdAt),
    note: typeof data.note === 'string' ? data.note : '',
    createdAt: toEpochMs(data.createdAt),
  };
}

function mapCategoryBudget(
  id: string,
  data: Record<string, unknown>
): CategoryBudget {
  return {
    id: typeof data.id === 'string' ? data.id : id,
    categoryName: typeof data.categoryName === 'string' ? data.categoryName : '',
    limit: typeof data.limit === 'number' ? data.limit : 0,
  };
}

function mapSplit(id: string, data: Record<string, unknown>): SplitRecord {
  const participants: SplitParticipant[] = Array.isArray(data.participants)
    ? data.participants
        .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
        .map((p) => ({
          name: typeof p.name === 'string' ? p.name : 'Friend',
          share: typeof p.share === 'number' ? p.share : 0,
          settled: Boolean(p.settled),
        }))
    : [];
  return {
    id: typeof data.id === 'string' ? data.id : id,
    title: typeof data.title === 'string' ? data.title : 'Split Bill',
    totalAmount: typeof data.totalAmount === 'number' ? data.totalAmount : 0,
    paidBy: typeof data.paidBy === 'string' ? data.paidBy : 'You',
    participants,
    createdAt: toEpochMs(data.createdAt),
  };
}

const VALID_NET_WORTH_CATEGORIES: readonly NetWorthCategory[] = [
  'CASH_BANK',
  'INVESTMENTS',
  'SAVINGS_VAULTS',
  'PROPERTY',
  'GOLD_OTHER',
  'HOME_LOAN',
  'CAR_LOAN',
  'PERSONAL_LOAN',
  'CREDIT_CARD',
  'OTHER_DEBT',
];

function mapNetWorthItem(id: string, data: Record<string, unknown>): NetWorthItem {
  const kind: NetWorthKind = data.kind === 'LIABILITY' ? 'LIABILITY' : 'ASSET';
  const rawCat = data.category as NetWorthCategory;
  const category: NetWorthCategory = VALID_NET_WORTH_CATEGORIES.includes(rawCat)
    ? rawCat
    : kind === 'LIABILITY'
    ? 'OTHER_DEBT'
    : 'CASH_BANK';
  return {
    id: typeof data.id === 'string' ? data.id : id,
    kind,
    category,
    title: typeof data.title === 'string' ? data.title : kind === 'ASSET' ? 'Asset' : 'Liability',
    amount: typeof data.amount === 'number' && Number.isFinite(data.amount) ? data.amount : 0,
    institution: typeof data.institution === 'string' ? data.institution : '',
    note: typeof data.note === 'string' ? data.note : '',
    createdAt: toEpochMs(data.createdAt),
    updatedAt: toEpochMs(data.updatedAt),
  };
}

function safeCategoryBudgetId(categoryName: string): string {
  const slug = categoryName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `cat_${slug || 'other'}`.slice(0, 120);
}

export const financeRepository = {
  // ─── INCOMES ───────────────────────────────────────────────────────────────

  subscribeIncomes(
    uid: string,
    month: number,
    year: number,
    onData: (incomes: Income[]) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    const path = `users/${uid}/incomes`;
    const safeMonth = clampInt(month, 1, 12, 1);
    const safeYear = clampInt(year, MIN_YEAR, MAX_YEAR, new Date().getFullYear());
    // Single-field query on year avoids composite index requirements
    const q = query(
      collection(db, 'users', uid, 'incomes'),
      where('year', '==', safeYear),
      limit(500)
    );
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapIncome(d.id, d.data()))
          .filter((item) => item.month === safeMonth)
          .sort((a, b) => b.receivedAt - a.receivedAt);
        onData(list);
      },
      (error) => {
        forwardSnapshotError(error, OperationType.LIST, path, onError);
      }
    );
  },

  async fetchIncomesForMonth(
    uid: string,
    month: number,
    year: number
  ): Promise<Income[]> {
    const path = `users/${uid}/incomes`;
    const safeMonth = clampInt(month, 1, 12, 1);
    const safeYear = clampInt(year, MIN_YEAR, MAX_YEAR, new Date().getFullYear());
    const q = query(
      collection(db, 'users', uid, 'incomes'),
      where('year', '==', safeYear),
      limit(500)
    );
    try {
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => mapIncome(d.id, d.data()))
        .filter((item) => item.month === safeMonth)
        .sort((a, b) => b.receivedAt - a.receivedAt);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async fetchAllIncomes(uid: string): Promise<Income[]> {
    const path = `users/${uid}/incomes`;
    const q = query(collection(db, 'users', uid, 'incomes'), limit(500));
    try {
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => mapIncome(d.id, d.data()))
        .sort((a, b) => b.receivedAt - a.receivedAt);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async addIncome(
    uid: string,
    input: {
      title: string;
      amount: number;
      source: IncomeSource;
      month: number;
      year: number;
      receivedAt: number;
      note: string;
    }
  ): Promise<void> {
    const id = generateId();
    const path = `users/${uid}/incomes/${id}`;
    const safeAmount = assertValidAmount(input.amount, {
      min: 0.01,
      max: 100_000_000,
      label: 'Income amount',
    });
    const safeSource = VALID_SOURCES.includes(input.source) ? input.source : 'OTHER';
    const payload = {
      id,
      title: clampStr(input.title, 40) || 'Income',
      amount: safeAmount,
      source: safeSource,
      month: clampInt(input.month, 1, 12, 1),
      year: clampInt(input.year, MIN_YEAR, MAX_YEAR, new Date().getFullYear()),
      receivedAt: sanitizeEpochMs(input.receivedAt),
      note: clampStr(input.note, 100),
      createdAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'users', uid, 'incomes', id), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async updateIncome(
    uid: string,
    incomeId: string,
    input: {
      title: string;
      amount: number;
      source: IncomeSource;
      month: number;
      year: number;
      receivedAt: number;
      note: string;
    }
  ): Promise<void> {
    if (!isValidFirestoreId(incomeId)) return;
    const path = `users/${uid}/incomes/${incomeId}`;
    const safeAmount = assertValidAmount(input.amount, {
      min: 0.01,
      max: 100_000_000,
      label: 'Income amount',
    });
    const safeSource = VALID_SOURCES.includes(input.source) ? input.source : 'OTHER';
    try {
      await updateDoc(doc(db, 'users', uid, 'incomes', incomeId), {
        title: clampStr(input.title, 40) || 'Income',
        amount: safeAmount,
        source: safeSource,
        month: clampInt(input.month, 1, 12, 1),
        year: clampInt(input.year, MIN_YEAR, MAX_YEAR, new Date().getFullYear()),
        receivedAt: sanitizeEpochMs(input.receivedAt),
        note: clampStr(input.note, 100),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteIncome(uid: string, incomeId: string): Promise<void> {
    if (!isValidFirestoreId(incomeId)) return;
    const path = `users/${uid}/incomes/${incomeId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'incomes', incomeId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // ─── CATEGORY BUDGETS ──────────────────────────────────────────────────────

  subscribeCategoryBudgets(
    uid: string,
    onData: (budgets: CategoryBudget[]) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    const path = `users/${uid}/categoryBudgets`;
    const q = query(collection(db, 'users', uid, 'categoryBudgets'), limit(100));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapCategoryBudget(d.id, d.data()))
          .sort((a, b) => a.categoryName.localeCompare(b.categoryName));
        onData(list);
      },
      (error) => {
        forwardSnapshotError(error, OperationType.LIST, path, onError);
      }
    );
  },

  async setCategoryBudget(
    uid: string,
    categoryName: string,
    limitAmount: number
  ): Promise<void> {
    const id = safeCategoryBudgetId(categoryName);
    const path = `users/${uid}/categoryBudgets/${id}`;
    const safeLimit = assertValidAmount(limitAmount, {
      min: 1,
      max: 10_000_000,
      label: 'Category budget limit',
    });
    const payload = {
      id,
      categoryName: clampStr(categoryName, 30) || 'Other',
      limit: safeLimit,
    };
    try {
      await setDoc(doc(db, 'users', uid, 'categoryBudgets', id), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async deleteCategoryBudget(uid: string, budgetId: string): Promise<void> {
    if (!isValidFirestoreId(budgetId)) return;
    const path = `users/${uid}/categoryBudgets/${budgetId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'categoryBudgets', budgetId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // ─── SPLIT BILL HISTORY ────────────────────────────────────────────────────

  subscribeSplits(
    uid: string,
    onData: (splits: SplitRecord[]) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    const path = `users/${uid}/splits`;
    const q = query(collection(db, 'users', uid, 'splits'), limit(100));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapSplit(d.id, d.data()))
          .sort((a, b) => b.createdAt - a.createdAt);
        onData(list);
      },
      (error) => {
        forwardSnapshotError(error, OperationType.LIST, path, onError);
      }
    );
  },

  async addSplit(
    uid: string,
    input: {
      title: string;
      totalAmount: number;
      paidBy: string;
      participants: SplitParticipant[];
    }
  ): Promise<void> {
    const safeTotal = assertValidAmount(input.totalAmount, {
      min: 0.01,
      max: 10_000_000,
      label: 'Split total',
    });
    const safeParticipants = validateAndReconcileSplit(
      safeTotal,
      input.participants,
      'INR'
    );

    const id = generateId();
    const path = `users/${uid}/splits/${id}`;

    const payload = {
      id,
      title: clampStr(input.title, 40) || 'Split Bill',
      totalAmount: safeTotal,
      paidBy: clampStr(input.paidBy, 30) || 'You',
      participants: safeParticipants,
      createdAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'users', uid, 'splits', id), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async updateSplitParticipants(
    uid: string,
    splitId: string,
    participants: SplitParticipant[]
  ): Promise<void> {
    if (!isValidFirestoreId(splitId)) return;
    const safeParticipants = sanitizeSplitParticipants(participants);
    if (safeParticipants.length === 0) {
      throw new Error('Split must keep at least one participant.');
    }
    const path = `users/${uid}/splits/${splitId}`;
    try {
      await updateDoc(doc(db, 'users', uid, 'splits', splitId), {
        participants: safeParticipants,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteSplit(uid: string, splitId: string): Promise<void> {
    if (!isValidFirestoreId(splitId)) return;
    const path = `users/${uid}/splits/${splitId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'splits', splitId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // ─── NET WORTH & ASSET TRACKER ─────────────────────────────────────────────

  subscribeNetWorthItems(
    uid: string,
    onData: (items: NetWorthItem[]) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    const path = `users/${uid}/netWorthItems`;
    const q = query(collection(db, 'users', uid, 'netWorthItems'), limit(100));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapNetWorthItem(d.id, d.data()))
          .sort((a, b) => {
            if (a.kind !== b.kind) return a.kind === 'ASSET' ? -1 : 1;
            return b.amount - a.amount;
          });
        onData(list);
      },
      (error) => {
        forwardSnapshotError(error, OperationType.LIST, path, onError);
      }
    );
  },

  async addNetWorthItem(
    uid: string,
    input: {
      id?: string;
      kind: NetWorthKind;
      category: NetWorthCategory;
      title: string;
      amount: number;
      institution: string;
      note: string;
    }
  ): Promise<void> {
    const id = input.id && isValidFirestoreId(input.id) ? input.id : generateId();
    const path = `users/${uid}/netWorthItems/${id}`;
    const safeKind: NetWorthKind = input.kind === 'LIABILITY' ? 'LIABILITY' : 'ASSET';
    const safeCategory: NetWorthCategory = VALID_NET_WORTH_CATEGORIES.includes(input.category)
      ? input.category
      : safeKind === 'LIABILITY'
      ? 'OTHER_DEBT'
      : 'CASH_BANK';
    const safeAmount = assertValidAmount(input.amount, {
      min: 0,
      max: 1_000_000_000,
      label: safeKind === 'ASSET' ? 'Asset value' : 'Liability balance',
    });
    const payload = {
      id,
      kind: safeKind,
      category: safeCategory,
      title: clampStr(input.title, 40) || (safeKind === 'ASSET' ? 'Asset' : 'Liability'),
      amount: safeAmount,
      institution: clampStr(input.institution, 40),
      note: clampStr(input.note, 60),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'users', uid, 'netWorthItems', id), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async updateNetWorthItem(
    uid: string,
    itemId: string,
    input: {
      kind: NetWorthKind;
      category: NetWorthCategory;
      title: string;
      amount: number;
      institution: string;
      note: string;
    }
  ): Promise<void> {
    if (!isValidFirestoreId(itemId)) return;
    const path = `users/${uid}/netWorthItems/${itemId}`;
    const safeKind: NetWorthKind = input.kind === 'LIABILITY' ? 'LIABILITY' : 'ASSET';
    const safeCategory: NetWorthCategory = VALID_NET_WORTH_CATEGORIES.includes(input.category)
      ? input.category
      : safeKind === 'LIABILITY'
      ? 'OTHER_DEBT'
      : 'CASH_BANK';
    const safeAmount = assertValidAmount(input.amount, {
      min: 0,
      max: 1_000_000_000,
      label: safeKind === 'ASSET' ? 'Asset value' : 'Liability balance',
    });
    try {
      await updateDoc(doc(db, 'users', uid, 'netWorthItems', itemId), {
        kind: safeKind,
        category: safeCategory,
        title: clampStr(input.title, 40) || (safeKind === 'ASSET' ? 'Asset' : 'Liability'),
        amount: safeAmount,
        institution: clampStr(input.institution, 40),
        note: clampStr(input.note, 60),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteNetWorthItem(uid: string, itemId: string): Promise<void> {
    if (!isValidFirestoreId(itemId)) return;
    const path = `users/${uid}/netWorthItems/${itemId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'netWorthItems', itemId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },
};
