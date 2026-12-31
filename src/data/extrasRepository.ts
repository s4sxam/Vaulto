import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import { assertValidAmount } from '../domain/money';
import { MAX_TRIP_ITEMS } from '../domain/trips';
import {
  ExpenseTemplate,
  PaymentMethod,
  TripBudget,
  TripItem,
  WarrantyItem,
} from '../types/models';
import { MAX_EXPENSE_AMOUNT } from '../utils/constants';
import {
  clampInt,
  clampStr,
  isValidFirestoreId,
  sanitizeEpochMs,
  sanitizeFirestoreId,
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

function normalizePaymentMethod(v: unknown): PaymentMethod {
  return v === 'CASH' || v === 'CARD' || v === 'BANK' ? v : 'UPI';
}

function normalizeHex(v: unknown, fallback = '#3A86FF'): string {
  return typeof v === 'string' && /^#[0-9A-Fa-f]{6}$/.test(v) ? v : fallback;
}

function normalizeDateStr(v: unknown): string {
  return typeof v === 'string' &&
    /^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/.test(v)
    ? v
    : '';
}

function mapTemplate(id: string, data: Record<string, unknown>): ExpenseTemplate {
  return {
    id: typeof data.id === 'string' ? data.id : id,
    label: typeof data.label === 'string' ? data.label : 'Quick Log',
    categoryId: typeof data.categoryId === 'string' ? data.categoryId : 'other',
    categoryName: typeof data.categoryName === 'string' ? data.categoryName : 'Other',
    categoryEmoji:
      typeof data.categoryEmoji === 'string' ? data.categoryEmoji : 'icon:tag',
    amount: typeof data.amount === 'number' ? data.amount : 0,
    note: typeof data.note === 'string' ? data.note : '',
    paymentMethod: normalizePaymentMethod(data.paymentMethod),
    createdAt: toEpochMs(data.createdAt),
  };
}

function mapTripItem(raw: unknown): TripItem | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const amount = typeof r.amount === 'number' ? r.amount : 0;
  if (!(amount > 0)) return null;
  return {
    id: sanitizeFirestoreId(r.id, generateId()),
    title: clampStr(r.title, 40) || 'Expense',
    amount,
    categoryName: clampStr(r.categoryName, 30) || 'Other',
    date: sanitizeEpochMs(r.date),
  };
}

function mapTrip(id: string, data: Record<string, unknown>): TripBudget {
  const items = Array.isArray(data.items)
    ? data.items.map(mapTripItem).filter((x): x is TripItem => x !== null).slice(0, MAX_TRIP_ITEMS)
    : [];
  return {
    id: typeof data.id === 'string' ? data.id : id,
    title: typeof data.title === 'string' ? data.title : 'Trip',
    budget: typeof data.budget === 'number' ? data.budget : 0,
    startDate: normalizeDateStr(data.startDate),
    endDate: normalizeDateStr(data.endDate),
    emoji: typeof data.emoji === 'string' ? data.emoji : 'icon:transport',
    accentColor: normalizeHex(data.accentColor, '#3A86FF'),
    note: typeof data.note === 'string' ? data.note : '',
    items,
    createdAt: toEpochMs(data.createdAt),
  };
}

function mapReceipt(id: string, data: Record<string, unknown>): WarrantyItem {
  return {
    id: typeof data.id === 'string' ? data.id : id,
    title: typeof data.title === 'string' ? data.title : 'Receipt',
    merchant: typeof data.merchant === 'string' ? data.merchant : '',
    amount: typeof data.amount === 'number' ? data.amount : 0,
    purchaseDate: normalizeDateStr(data.purchaseDate),
    warrantyMonths: clampInt(data.warrantyMonths, 0, 120, 0),
    categoryName: typeof data.categoryName === 'string' ? data.categoryName : 'Shopping',
    note: typeof data.note === 'string' ? data.note : '',
    hasLocalPhoto: Boolean(data.hasLocalPhoto),
    createdAt: toEpochMs(data.createdAt),
  };
}

export const extrasRepository = {
  // ─── QUICK EXPENSE TEMPLATES ─────────────────────────────────────────────

  subscribeTemplates(
    uid: string,
    onData: (items: ExpenseTemplate[]) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    if (!isValidFirestoreId(uid)) {
      onData([]);
      return () => {};
    }
    const path = `users/${uid}/templates`;
    const q = query(collection(db, path), limit(50));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapTemplate(d.id, d.data()))
          .sort((a, b) => b.createdAt - a.createdAt);
        onData(list);
      },
      (err) => forwardSnapshotError(err, OperationType.LIST, path, onError)
    );
  },

  async addTemplate(
    uid: string,
    input: {
      label: string;
      categoryId: string;
      categoryName: string;
      categoryEmoji: string;
      amount: number;
      note: string;
      paymentMethod: PaymentMethod;
    }
  ): Promise<void> {
    const id = generateId();
    const path = `users/${uid}/templates/${id}`;
    const label = clampStr(input.label, 32);
    if (!label) throw new Error('Enter a short template name.');
    const safeAmount = assertValidAmount(input.amount, {
      min: 0.01,
      max: MAX_EXPENSE_AMOUNT,
      label: 'Template amount',
    });
    try {
      await setDoc(doc(db, path), {
        id,
        label,
        categoryId: sanitizeFirestoreId(input.categoryId, 'other'),
        categoryName: clampStr(input.categoryName, 30) || 'Other',
        categoryEmoji: clampStr(input.categoryEmoji, 16) || 'icon:tag',
        amount: safeAmount,
        note: clampStr(input.note, 100),
        paymentMethod: normalizePaymentMethod(input.paymentMethod),
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async deleteTemplate(uid: string, templateId: string): Promise<void> {
    if (!isValidFirestoreId(templateId)) return;
    const path = `users/${uid}/templates/${templateId}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // ─── TRIP & EVENT BUDGETS ────────────────────────────────────────────────

  subscribeTrips(
    uid: string,
    onData: (items: TripBudget[]) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    if (!isValidFirestoreId(uid)) {
      onData([]);
      return () => {};
    }
    const path = `users/${uid}/trips`;
    const q = query(collection(db, path), limit(50));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapTrip(d.id, d.data()))
          .sort((a, b) => b.createdAt - a.createdAt);
        onData(list);
      },
      (err) => forwardSnapshotError(err, OperationType.LIST, path, onError)
    );
  },

  async addTrip(
    uid: string,
    input: {
      title: string;
      budget: number;
      startDate: string;
      endDate: string;
      emoji: string;
      accentColor: string;
      note: string;
    }
  ): Promise<void> {
    const id = generateId();
    const path = `users/${uid}/trips/${id}`;
    const title = clampStr(input.title, 40);
    if (!title) throw new Error('Enter a trip or event name.');
    const safeBudget = assertValidAmount(input.budget, {
      min: 1,
      max: 10_000_000,
      label: 'Trip budget',
    });
    try {
      await setDoc(doc(db, path), {
        id,
        title,
        budget: safeBudget,
        startDate: normalizeDateStr(input.startDate),
        endDate: normalizeDateStr(input.endDate),
        emoji: clampStr(input.emoji, 16) || 'icon:transport',
        accentColor: normalizeHex(input.accentColor, '#3A86FF'),
        note: clampStr(input.note, 100),
        items: [],
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async updateTrip(
    uid: string,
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
  ): Promise<void> {
    if (!isValidFirestoreId(tripId)) return;
    const path = `users/${uid}/trips/${tripId}`;
    const title = clampStr(input.title, 40);
    if (!title) throw new Error('Enter a trip or event name.');
    const safeBudget = assertValidAmount(input.budget, {
      min: 1,
      max: 10_000_000,
      label: 'Trip budget',
    });
    try {
      await updateDoc(doc(db, path), {
        title,
        budget: safeBudget,
        startDate: normalizeDateStr(input.startDate),
        endDate: normalizeDateStr(input.endDate),
        emoji: clampStr(input.emoji, 16) || 'icon:transport',
        accentColor: normalizeHex(input.accentColor, '#3A86FF'),
        note: clampStr(input.note, 100),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async updateTripItems(
    uid: string,
    tripId: string,
    items: readonly TripItem[]
  ): Promise<void> {
    if (!isValidFirestoreId(tripId)) return;
    const path = `users/${uid}/trips/${tripId}`;
    const safeItems = items.slice(0, MAX_TRIP_ITEMS).map((item) => ({
      id: sanitizeFirestoreId(item.id, generateId()),
      title: clampStr(item.title, 40) || 'Expense',
      amount: assertValidAmount(item.amount, {
        min: 0.01,
        max: 10_000_000,
        label: 'Trip item amount',
      }),
      categoryName: clampStr(item.categoryName, 30) || 'Other',
      date: sanitizeEpochMs(item.date),
    }));
    try {
      await updateDoc(doc(db, path), { items: safeItems });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteTrip(uid: string, tripId: string): Promise<void> {
    if (!isValidFirestoreId(tripId)) return;
    const path = `users/${uid}/trips/${tripId}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // ─── RECEIPT & WARRANTY VAULT ────────────────────────────────────────────

  subscribeReceipts(
    uid: string,
    onData: (items: WarrantyItem[]) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    if (!isValidFirestoreId(uid)) {
      onData([]);
      return () => {};
    }
    const path = `users/${uid}/receipts`;
    const q = query(collection(db, path), limit(100));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapReceipt(d.id, d.data()))
          .sort((a, b) => b.createdAt - a.createdAt);
        onData(list);
      },
      (err) => forwardSnapshotError(err, OperationType.LIST, path, onError)
    );
  },

  async addReceipt(
    uid: string,
    input: {
      id?: string;
      title: string;
      merchant: string;
      amount: number;
      purchaseDate: string;
      warrantyMonths: number;
      categoryName: string;
      note: string;
      hasLocalPhoto: boolean;
    }
  ): Promise<string> {
    const id = input.id && isValidFirestoreId(input.id) ? input.id : generateId();
    const path = `users/${uid}/receipts/${id}`;
    const title = clampStr(input.title, 40);
    if (!title) throw new Error('Enter an item or receipt title.');
    const safeDate = normalizeDateStr(input.purchaseDate);
    if (!safeDate) throw new Error('Choose a valid purchase date.');
    const safeAmount = assertValidAmount(input.amount, {
      min: 0.01,
      max: 100_000_000,
      label: 'Purchase amount',
    });
    try {
      await setDoc(doc(db, path), {
        id,
        title,
        merchant: clampStr(input.merchant, 40),
        amount: safeAmount,
        purchaseDate: safeDate,
        warrantyMonths: clampInt(input.warrantyMonths, 0, 120, 0),
        categoryName: clampStr(input.categoryName, 30) || 'Shopping',
        note: clampStr(input.note, 100),
        hasLocalPhoto: Boolean(input.hasLocalPhoto),
        createdAt: serverTimestamp(),
      });
      return id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async updateReceipt(
    uid: string,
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
  ): Promise<void> {
    if (!isValidFirestoreId(receiptId)) return;
    const path = `users/${uid}/receipts/${receiptId}`;
    const title = clampStr(input.title, 40);
    if (!title) throw new Error('Enter an item or receipt title.');
    const safeDate = normalizeDateStr(input.purchaseDate);
    if (!safeDate) throw new Error('Choose a valid purchase date.');
    const safeAmount = assertValidAmount(input.amount, {
      min: 0.01,
      max: 100_000_000,
      label: 'Purchase amount',
    });
    try {
      await updateDoc(doc(db, path), {
        title,
        merchant: clampStr(input.merchant, 40),
        amount: safeAmount,
        purchaseDate: safeDate,
        warrantyMonths: clampInt(input.warrantyMonths, 0, 120, 0),
        categoryName: clampStr(input.categoryName, 30) || 'Shopping',
        note: clampStr(input.note, 100),
        hasLocalPhoto: Boolean(input.hasLocalPhoto),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteReceipt(uid: string, receiptId: string): Promise<void> {
    if (!isValidFirestoreId(receiptId)) return;
    const path = `users/${uid}/receipts/${receiptId}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },
};
