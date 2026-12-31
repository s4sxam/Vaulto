import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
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
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import {
  Category,
  Expense,
  FamilyGroup,
  FamilyMemberProfile,
  PaymentMethod,
  SpaceType,
} from '../types/models';
import { DEFAULT_CATEGORIES, MAX_EXPENSE_AMOUNT } from '../utils/constants';
import {
  clampCurrency,
  clampInt,
  clampStr,
  isValidFirestoreId,
  MAX_YEAR,
  MIN_YEAR,
  normalizeMemberProfile,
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

function mapMemberProfiles(
  raw: unknown
): Record<string, FamilyMemberProfile> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, FamilyMemberProfile> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const rec = v as Record<string, unknown>;
      out[k] = {
        name: typeof rec.name === 'string' && rec.name ? rec.name : 'Member',
        emoji:
          typeof rec.emoji === 'string' && rec.emoji
            ? rec.emoji
            : 'avatar:family',
      };
    }
  }
  return out;
}

function mapFamily(id: string, data: Record<string, unknown>): FamilyGroup {
  return {
    id: typeof data.id === 'string' ? data.id : id,
    name: typeof data.name === 'string' ? data.name : 'Family',
    createdBy: typeof data.createdBy === 'string' ? data.createdBy : '',
    members: Array.isArray(data.members)
      ? data.members.filter((m): m is string => typeof m === 'string')
      : [],
    memberProfiles: mapMemberProfiles(data.memberProfiles),
    monthlyBudget: typeof data.monthlyBudget === 'number' ? data.monthlyBudget : 0,
    createdAt: toEpochMs(data.createdAt),
  };
}

function mapCategory(id: string, data: Record<string, unknown>): Category {
  return {
    id: typeof data.id === 'string' ? data.id : id,
    name: typeof data.name === 'string' ? data.name : '',
    emoji: typeof data.emoji === 'string' ? data.emoji : 'icon:tag',
    colorHex: typeof data.colorHex === 'string' ? data.colorHex : '#78C552',
    isDefault: Boolean(data.isDefault),
  };
}

function mapExpense(id: string, data: Record<string, unknown>): Expense {
  const createdMs = toEpochMs(data.createdAt);
  const spentMs =
    typeof data.spentAt === 'number' && data.spentAt > 0
      ? data.spentAt
      : data.spentAt instanceof Timestamp
        ? data.spentAt.toMillis()
        : createdMs;
  const pm = data.paymentMethod;
  const paymentMethod: PaymentMethod | undefined =
    pm === 'UPI' || pm === 'CASH' || pm === 'CARD' || pm === 'BANK'
      ? pm
      : undefined;
  return {
    id: typeof data.id === 'string' ? data.id : id,
    spaceType:
      data.spaceType === SpaceType.FAMILY ? SpaceType.FAMILY : SpaceType.PERSONAL,
    familyId: typeof data.familyId === 'string' ? data.familyId : '',
    userId: typeof data.userId === 'string' ? data.userId : '',
    userName: typeof data.userName === 'string' ? data.userName : 'Member',
    userEmoji: typeof data.userEmoji === 'string' ? data.userEmoji : 'avatar:family',
    categoryId: typeof data.categoryId === 'string' ? data.categoryId : '',
    categoryName: typeof data.categoryName === 'string' ? data.categoryName : '',
    categoryEmoji:
      typeof data.categoryEmoji === 'string' ? data.categoryEmoji : 'icon:tag',
    amount: typeof data.amount === 'number' ? data.amount : 0,
    note: typeof data.note === 'string' ? data.note : '',
    month: typeof data.month === 'number' ? data.month : 1,
    year: typeof data.year === 'number' ? data.year : new Date().getFullYear(),
    date: spentMs,
    ...(paymentMethod ? { paymentMethod } : {}),
  };
}

export const budgetRepository = {
  // ─── FAMILY GROUP ──────────────────────────────────────────────────────────

  async createFamily(
    creatorUid: string,
    familyName: string,
    budget: number,
    creatorProfile?: FamilyMemberProfile
  ): Promise<FamilyGroup> {
    const safeName = clampStr(familyName, 30);
    if (!safeName) {
      throw new Error('Please enter a family group name.');
    }
    const familyId = generateId();
    const safeBudget = clampCurrency(budget, 1, 10_000_000, 1);
    const memberProfiles: Record<string, FamilyMemberProfile> = creatorProfile
      ? { [creatorUid]: normalizeMemberProfile(creatorProfile) }
      : {};
    const batch = writeBatch(db);
    const familyRef = doc(db, 'families', familyId);
    const userRef = doc(db, 'users', creatorUid);

    batch.set(familyRef, {
      id: familyId,
      name: safeName,
      createdBy: creatorUid,
      members: [creatorUid],
      memberProfiles,
      monthlyBudget: safeBudget,
      createdAt: serverTimestamp(),
    });
    batch.update(userRef, { familyId });

    try {
      await batch.commit();
      return {
        id: familyId,
        name: safeName,
        createdBy: creatorUid,
        members: [creatorUid],
        memberProfiles,
        monthlyBudget: safeBudget,
        createdAt: Date.now(),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `families/${familyId}`);
    }
  },

  async joinFamily(
    uid: string,
    familyId: string,
    memberProfile?: FamilyMemberProfile
  ): Promise<FamilyGroup | null> {
    const trimmed = familyId.trim();
    if (!isValidFirestoreId(trimmed)) return null;

    const familyRef = doc(db, 'families', trimmed);
    const userRef = doc(db, 'users', uid);

    try {
      const snap = await getDoc(familyRef);
      if (!snap.exists()) return null;

      const family = mapFamily(trimmed, snap.data());
      const nextProfile = memberProfile ? normalizeMemberProfile(memberProfile) : null;

      if (family.members.includes(uid)) {
        const batch = writeBatch(db);
        if (nextProfile) {
          batch.update(familyRef, { [`memberProfiles.${uid}`]: nextProfile });
        }
        batch.update(userRef, { familyId: trimmed });
        await batch.commit();
        return {
          ...family,
          memberProfiles: nextProfile
            ? { ...(family.memberProfiles ?? {}), [uid]: nextProfile }
            : family.memberProfiles,
        };
      }

      if (family.members.length >= 20) {
        return null;
      }

      const batch = writeBatch(db);
      if (nextProfile) {
        batch.update(familyRef, {
          members: arrayUnion(uid),
          [`memberProfiles.${uid}`]: nextProfile,
        });
      } else {
        batch.update(familyRef, { members: arrayUnion(uid) });
      }
      batch.update(userRef, { familyId: trimmed });
      await batch.commit();

      return {
        ...family,
        members: [...family.members, uid],
        memberProfiles: nextProfile
          ? { ...(family.memberProfiles ?? {}), [uid]: nextProfile }
          : family.memberProfiles,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `families/${trimmed}`);
    }
  },

  async renameFamily(familyId: string, name: string): Promise<void> {
    if (!isValidFirestoreId(familyId)) return;
    const path = `families/${familyId}`;
    const safeName = clampStr(name, 30);
    if (!safeName) {
      throw new Error('Family name cannot be empty.');
    }
    try {
      await updateDoc(doc(db, 'families', familyId), { name: safeName });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async syncMemberProfile(
    familyId: string,
    uid: string,
    profile: FamilyMemberProfile
  ): Promise<void> {
    if (!isValidFirestoreId(familyId) || !isValidFirestoreId(uid)) return;
    const path = `families/${familyId}`;
    const normalized = normalizeMemberProfile(profile);
    try {
      await updateDoc(doc(db, 'families', familyId), {
        [`memberProfiles.${uid}`]: normalized,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async leaveFamily(uid: string, familyId: string): Promise<void> {
    if (!isValidFirestoreId(uid) || !isValidFirestoreId(familyId)) return;
    const path = `families/${familyId}`;
    const familyRef = doc(db, 'families', familyId);
    try {
      const snap = await getDoc(familyRef);
      const data = snap.exists() ? snap.data() : null;
      const hasProfileEntry =
        Boolean(data) &&
        typeof data?.memberProfiles === 'object' &&
        data?.memberProfiles !== null &&
        !Array.isArray(data?.memberProfiles) &&
        uid in (data.memberProfiles as Record<string, unknown>);

      const batch = writeBatch(db);
      if (snap.exists()) {
        batch.update(
          familyRef,
          hasProfileEntry
            ? {
                members: arrayRemove(uid),
                [`memberProfiles.${uid}`]: deleteField(),
              }
            : {
                members: arrayRemove(uid),
              }
        );
      }
      batch.update(doc(db, 'users', uid), { familyId: '' });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  subscribeFamily(
    familyId: string,
    onData: (family: FamilyGroup | null) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    if (!isValidFirestoreId(familyId)) {
      onData(null);
      return () => {};
    }
    const path = `families/${familyId}`;
    return onSnapshot(
      doc(db, 'families', familyId),
      (snap) => {
        onData(snap.exists() ? mapFamily(snap.id, snap.data()) : null);
      },
      (error) => {
        forwardSnapshotError(error, OperationType.GET, path, onError);
      }
    );
  },

  async updateFamilyBudget(familyId: string, budget: number): Promise<void> {
    if (!isValidFirestoreId(familyId)) return;
    const path = `families/${familyId}`;
    const safeBudget = clampCurrency(budget, 1, 10_000_000, 1);
    try {
      await updateDoc(doc(db, 'families', familyId), {
        monthlyBudget: safeBudget,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  // ─── PERSONAL BUDGET ───────────────────────────────────────────────────────

  async setPersonalBudget(
    uid: string,
    month: number,
    year: number,
    amount: number
  ): Promise<void> {
    const safeMonth = clampInt(month, 1, 12, 1);
    const safeYear = clampInt(year, MIN_YEAR, MAX_YEAR, new Date().getFullYear());
    const id = `${uid}_${safeMonth}_${safeYear}`;
    const path = `budgets/${id}`;
    const safeAmount = clampCurrency(amount, 1, 10_000_000, 1);
    const ref = doc(db, 'budgets', id);

    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, { amount: safeAmount });
      } else {
        await setDoc(ref, {
          id,
          ownerId: uid,
          spaceType: SpaceType.PERSONAL,
          month: safeMonth,
          year: safeYear,
          amount: safeAmount,
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  subscribePersonalBudget(
    uid: string,
    month: number,
    year: number,
    onData: (amount: number) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    const safeMonth = clampInt(month, 1, 12, 1);
    const safeYear = clampInt(year, MIN_YEAR, MAX_YEAR, new Date().getFullYear());
    const id = `${uid}_${safeMonth}_${safeYear}`;
    const path = `budgets/${id}`;
    return onSnapshot(
      doc(db, 'budgets', id),
      (snap) => {
        if (!snap.exists()) {
          onData(0);
          return;
        }
        const data = snap.data();
        onData(typeof data.amount === 'number' ? data.amount : 0);
      },
      (error) => {
        forwardSnapshotError(error, OperationType.GET, path, onError);
      }
    );
  },

  // ─── CATEGORIES ────────────────────────────────────────────────────────────

  subscribeUserCategories(
    uid: string,
    onData: (categories: Category[]) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    const path = `users/${uid}/categories`;
    const q = query(collection(db, 'users', uid, 'categories'), limit(50));
    return onSnapshot(
      q,
      (snap) => {
        const custom = snap.docs.map((d) => mapCategory(d.id, d.data()));
        onData([...DEFAULT_CATEGORIES, ...custom]);
      },
      (error) => {
        forwardSnapshotError(error, OperationType.LIST, path, onError);
      }
    );
  },

  async addCustomCategory(
    uid: string,
    name: string,
    emoji: string
  ): Promise<Category> {
    const safeName = clampStr(name, 20);
    if (!safeName) {
      throw new Error('Category name is required.');
    }
    const id = generateId();
    const path = `users/${uid}/categories/${id}`;
    const cat: Category = {
      id,
      name: safeName,
      emoji: clampStr(emoji, 16) || 'icon:tag',
      colorHex: '#78C552',
      isDefault: false,
    };
    try {
      await setDoc(doc(db, 'users', uid, 'categories', id), cat);
      return cat;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async deleteCustomCategory(uid: string, categoryId: string): Promise<void> {
    if (!isValidFirestoreId(categoryId)) return;
    const path = `users/${uid}/categories/${categoryId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'categories', categoryId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // ─── EXPENSES ──────────────────────────────────────────────────────────────

  async addExpense(input: {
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
    month: number;
    year: number;
    spentAt?: number;
    paymentMethod?: PaymentMethod;
  }): Promise<void> {
    const safeFamilyId =
      input.spaceType === SpaceType.FAMILY ? input.familyId.trim() : '';
    if (input.spaceType === SpaceType.FAMILY && !isValidFirestoreId(safeFamilyId)) {
      throw new Error('Join or create a family space before adding a family expense.');
    }

    const id = generateId();
    const path = `expenses/${id}`;
    const nowYear = new Date().getFullYear();
    const safeAmount = clampCurrency(input.amount, 0.01, MAX_EXPENSE_AMOUNT, 0.01);
    const safeMonth = clampInt(input.month, 1, 12, 1);
    const safeYear = clampInt(input.year, MIN_YEAR, MAX_YEAR, nowYear);
    const safeCategoryId = sanitizeFirestoreId(input.categoryId, 'other');

    const payload: Record<string, unknown> = {
      id,
      spaceType: input.spaceType === SpaceType.FAMILY ? SpaceType.FAMILY : SpaceType.PERSONAL,
      familyId: safeFamilyId,
      userId: input.userId,
      userName: clampStr(input.userName, 100) || 'Member',
      userEmoji: clampStr(input.userEmoji, 16) || 'avatar:family',
      categoryId: safeCategoryId,
      categoryName: clampStr(input.categoryName, 30) || 'Other',
      categoryEmoji: clampStr(input.categoryEmoji, 16) || 'icon:tag',
      amount: safeAmount,
      note: clampStr(input.note, 100),
      month: safeMonth,
      year: safeYear,
      createdAt: serverTimestamp(),
    };
    if (typeof input.spentAt === 'number' && Number.isFinite(input.spentAt) && input.spentAt > 0) {
      payload.spentAt = sanitizeEpochMs(input.spentAt);
    }
    if (
      input.paymentMethod === 'UPI' ||
      input.paymentMethod === 'CASH' ||
      input.paymentMethod === 'CARD' ||
      input.paymentMethod === 'BANK'
    ) {
      payload.paymentMethod = input.paymentMethod;
    }
    try {
      await setDoc(doc(db, 'expenses', id), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async updateExpense(
    id: string,
    patch: {
      categoryId: string;
      categoryName: string;
      categoryEmoji: string;
      amount: number;
      note: string;
      month: number;
      year: number;
      spentAt: number;
      paymentMethod?: PaymentMethod;
    }
  ): Promise<void> {
    if (!isValidFirestoreId(id)) return;
    const path = `expenses/${id}`;
    const safeAmount = clampCurrency(patch.amount, 0.01, MAX_EXPENSE_AMOUNT, 0.01);
    const safeMonth = clampInt(patch.month, 1, 12, 1);
    const safeYear = clampInt(patch.year, MIN_YEAR, MAX_YEAR, new Date().getFullYear());
    const validPaymentMethod: PaymentMethod | undefined =
      patch.paymentMethod === 'UPI' ||
      patch.paymentMethod === 'CASH' ||
      patch.paymentMethod === 'CARD' ||
      patch.paymentMethod === 'BANK'
        ? patch.paymentMethod
        : undefined;
    const data = {
      categoryId: sanitizeFirestoreId(patch.categoryId, 'other'),
      categoryName: clampStr(patch.categoryName, 30) || 'Other',
      categoryEmoji: clampStr(patch.categoryEmoji, 16) || 'icon:tag',
      amount: safeAmount,
      note: clampStr(patch.note, 100),
      month: safeMonth,
      year: safeYear,
      spentAt: sanitizeEpochMs(patch.spentAt),
      ...(validPaymentMethod ? { paymentMethod: validPaymentMethod } : {}),
    };
    try {
      await updateDoc(doc(db, 'expenses', id), data);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteExpense(id: string): Promise<void> {
    if (!isValidFirestoreId(id)) return;
    const path = `expenses/${id}`;
    try {
      await deleteDoc(doc(db, 'expenses', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async fetchExpensesForMonth(
    spaceType: SpaceType,
    ownerOrFamilyId: string,
    month: number,
    year: number
  ): Promise<Expense[]> {
    const path = 'expenses';
    if (!isValidFirestoreId(ownerOrFamilyId)) return [];
    const safeMonth = clampInt(month, 1, 12, 1);
    const safeYear = clampInt(year, MIN_YEAR, MAX_YEAR, new Date().getFullYear());
    // Single-field queries avoid composite index failures in Firestore Enterprise Edition
    const q =
      spaceType === SpaceType.PERSONAL
        ? query(collection(db, path), where('userId', '==', ownerOrFamilyId), limit(1000))
        : query(collection(db, path), where('familyId', '==', ownerOrFamilyId), limit(1000));
    try {
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => mapExpense(d.id, d.data()))
        .filter(
          (e) =>
            e.spaceType === spaceType && e.month === safeMonth && e.year === safeYear
        )
        .sort((a, b) => b.date - a.date);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async fetchPersonalBudget(
    uid: string,
    month: number,
    year: number
  ): Promise<number> {
    const safeMonth = clampInt(month, 1, 12, 1);
    const safeYear = clampInt(year, MIN_YEAR, MAX_YEAR, new Date().getFullYear());
    const id = `${uid}_${safeMonth}_${safeYear}`;
    const path = `budgets/${id}`;
    try {
      const snap = await getDoc(doc(db, 'budgets', id));
      if (!snap.exists()) return 0;
      const val = snap.data().amount;
      return typeof val === 'number' ? val : 0;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },

  async fetchAllExpenses(
    spaceType: SpaceType,
    ownerOrFamilyId: string
  ): Promise<Expense[]> {
    const path = 'expenses';
    if (!isValidFirestoreId(ownerOrFamilyId)) return [];
    const q =
      spaceType === SpaceType.PERSONAL
        ? query(collection(db, path), where('userId', '==', ownerOrFamilyId), limit(1000))
        : query(collection(db, path), where('familyId', '==', ownerOrFamilyId), limit(1000));
    try {
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => mapExpense(d.id, d.data()))
        .filter((e) => e.spaceType === spaceType)
        .sort((a, b) => b.date - a.date);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async fetchExpensesForRange(
    spaceType: SpaceType,
    ownerOrFamilyId: string,
    fromMs: number,
    toMs: number
  ): Promise<Expense[]> {
    const all = await this.fetchAllExpenses(spaceType, ownerOrFamilyId);
    return all.filter((e) => e.date >= fromMs && e.date <= toMs);
  },

  subscribePersonalExpenses(
    uid: string,
    month: number,
    year: number,
    onData: (expenses: Expense[]) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    if (!isValidFirestoreId(uid)) {
      onData([]);
      return () => {};
    }
    const path = 'expenses';
    const safeMonth = clampInt(month, 1, 12, 1);
    const safeYear = clampInt(year, MIN_YEAR, MAX_YEAR, new Date().getFullYear());
    const q = query(collection(db, path), where('userId', '==', uid), limit(1000));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapExpense(d.id, d.data()))
          .filter(
            (e) =>
              e.spaceType === SpaceType.PERSONAL &&
              e.month === safeMonth &&
              e.year === safeYear
          )
          .sort((a, b) => b.date - a.date);
        onData(list);
      },
      (error) => {
        forwardSnapshotError(error, OperationType.LIST, path, onError);
      }
    );
  },

  subscribeFamilyExpenses(
    familyId: string,
    month: number,
    year: number,
    onData: (expenses: Expense[]) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    if (!isValidFirestoreId(familyId)) {
      onData([]);
      return () => {};
    }
    const path = 'expenses';
    const safeMonth = clampInt(month, 1, 12, 1);
    const safeYear = clampInt(year, MIN_YEAR, MAX_YEAR, new Date().getFullYear());
    const q = query(collection(db, path), where('familyId', '==', familyId), limit(1000));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapExpense(d.id, d.data()))
          .filter(
            (e) =>
              e.spaceType === SpaceType.FAMILY &&
              e.month === safeMonth &&
              e.year === safeYear
          )
          .sort((a, b) => b.date - a.date);
        onData(list);
      },
      (error) => {
        forwardSnapshotError(error, OperationType.LIST, path, onError);
      }
    );
  },
};
