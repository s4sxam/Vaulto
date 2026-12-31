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
  SplitParticipant,
  SplitRecord,
} from '../types/models';
import { generateId } from '../utils/formatters';

function toEpochMs(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number') return value;
  return Date.now();
}

function clampStr(value: string, max: number): string {
  return value.trim().slice(0, max);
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
    onData: (incomes: Income[]) => void
  ): Unsubscribe {
    const path = `users/${uid}/incomes`;
    const q = query(
      collection(db, 'users', uid, 'incomes'),
      where('month', '==', month),
      where('year', '==', year),
      limit(100)
    );
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapIncome(d.id, d.data()))
          .sort((a, b) => b.receivedAt - a.receivedAt);
        onData(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
  },

  async fetchIncomesForMonth(
    uid: string,
    month: number,
    year: number
  ): Promise<Income[]> {
    const path = `users/${uid}/incomes`;
    const q = query(
      collection(db, 'users', uid, 'incomes'),
      where('month', '==', month),
      where('year', '==', year),
      limit(100)
    );
    try {
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => mapIncome(d.id, d.data()))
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
    const safeAmount = Math.min(Math.max(Number(input.amount), 1), 100_000_000);
    const payload = {
      id,
      title: clampStr(input.title, 40) || 'Income',
      amount: safeAmount,
      source: input.source,
      month: input.month,
      year: input.year,
      receivedAt: Math.min(Math.max(input.receivedAt, 1), 4102444800000),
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
    const path = `users/${uid}/incomes/${incomeId}`;
    const safeAmount = Math.min(Math.max(Number(input.amount), 1), 100_000_000);
    try {
      await updateDoc(doc(db, 'users', uid, 'incomes', incomeId), {
        title: clampStr(input.title, 40) || 'Income',
        amount: safeAmount,
        source: input.source,
        month: input.month,
        year: input.year,
        receivedAt: Math.min(Math.max(input.receivedAt, 1), 4102444800000),
        note: clampStr(input.note, 100),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteIncome(uid: string, incomeId: string): Promise<void> {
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
    onData: (budgets: CategoryBudget[]) => void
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
        handleFirestoreError(error, OperationType.LIST, path);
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
    const safeLimit = Math.min(Math.max(Number(limitAmount), 1), 10_000_000);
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
    onData: (splits: SplitRecord[]) => void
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
        handleFirestoreError(error, OperationType.LIST, path);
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
    const id = generateId();
    const path = `users/${uid}/splits/${id}`;
    const safeTotal = Math.min(Math.max(Number(input.totalAmount), 1), 10_000_000);
    const safeParticipants = input.participants.slice(0, 20).map((p) => ({
      name: clampStr(p.name, 30) || 'Friend',
      share: Math.round(Math.max(Number(p.share) || 0, 0) * 100) / 100,
      settled: Boolean(p.settled),
    }));
    if (safeParticipants.length === 0) return;

    const payload = {
      id,
      title: clampStr(input.title, 40) || 'Split Bill',
      totalAmount: Math.round(safeTotal * 100) / 100,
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
    const path = `users/${uid}/splits/${splitId}`;
    try {
      await updateDoc(doc(db, 'users', uid, 'splits', splitId), {
        participants: participants.slice(0, 20),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteSplit(uid: string, splitId: string): Promise<void> {
    const path = `users/${uid}/splits/${splitId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'splits', splitId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },
};
