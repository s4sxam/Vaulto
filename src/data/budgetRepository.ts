import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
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
import { generateId } from '../utils/formatters';

function toEpochMs(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number') return value;
  return Date.now();
}

function clampStr(value: string, max: number): string {
  return value.trim().slice(0, max);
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
    const familyId = generateId();
    const safeName = clampStr(familyName, 30);
    const safeBudget = Math.min(Math.max(Number(budget), 1), 10_000_000);
    const memberProfiles: Record<string, FamilyMemberProfile> = creatorProfile
      ? {
          [creatorUid]: {
            name: clampStr(creatorProfile.name, 40) || 'Member',
            emoji: clampStr(creatorProfile.emoji, 16) || 'avatar:family',
          },
        }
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
    if (!trimmed || !/^[a-zA-Z0-9_-]{1,128}$/.test(trimmed)) return null;

    const familyRef = doc(db, 'families', trimmed);
    const userRef = doc(db, 'users', uid);

    try {
      const snap = await getDoc(familyRef);
      if (!snap.exists()) return null;

      const family = mapFamily(trimmed, snap.data());
      const nextProfile: FamilyMemberProfile | null = memberProfile
        ? {
            name: clampStr(memberProfile.name, 40) || 'Member',
            emoji: clampStr(memberProfile.emoji, 16) || 'avatar:family',
          }
        : null;

      if (family.members.includes(uid)) {
        await updateDoc(userRef, { familyId: trimmed });
        return family;
      }

      if (family.members.length >= 20) {
        return null;
      }

      const batch = writeBatch(db);
      if (nextProfile) {
        const mergedProfiles = {
          ...(family.memberProfiles ?? {}),
          [uid]: nextProfile,
        };
        batch.update(familyRef, {
          members: arrayUnion(uid),
          memberProfiles: mergedProfiles,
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
    const path = `families/${familyId}`;
    const safeName = clampStr(name, 30);
    if (!safeName) return;
    try {
      await updateDoc(doc(db, 'families', familyId), { name: safeName });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async syncMemberProfile(
    familyId: string,
    uid: string,
    profile: FamilyMemberProfile,
    currentProfiles?: Record<string, FamilyMemberProfile>
  ): Promise<void> {
    const path = `families/${familyId}`;
    const nextProfiles = {
      ...(currentProfiles ?? {}),
      [uid]: {
        name: clampStr(profile.name, 40) || 'Member',
        emoji: clampStr(profile.emoji, 16) || 'avatar:family',
      },
    };
    try {
      await updateDoc(doc(db, 'families', familyId), {
        memberProfiles: nextProfiles,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async leaveFamily(uid: string, familyId: string): Promise<void> {
    const path = `families/${familyId}`;
    const batch = writeBatch(db);
    batch.update(doc(db, 'families', familyId), {
      members: arrayRemove(uid),
    });
    batch.update(doc(db, 'users', uid), { familyId: '' });
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  subscribeFamily(
    familyId: string,
    onData: (family: FamilyGroup | null) => void
  ): Unsubscribe {
    const path = `families/${familyId}`;
    return onSnapshot(
      doc(db, 'families', familyId),
      (snap) => {
        onData(snap.exists() ? mapFamily(snap.id, snap.data()) : null);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, path);
      }
    );
  },

  async updateFamilyBudget(familyId: string, budget: number): Promise<void> {
    const path = `families/${familyId}`;
    const safeBudget = Math.min(Math.max(Number(budget), 1), 10_000_000);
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
    const id = `${uid}_${month}_${year}`;
    const path = `budgets/${id}`;
    const safeAmount = Math.min(Math.max(Number(amount), 1), 10_000_000);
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
          month,
          year,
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
    onData: (amount: number) => void
  ): Unsubscribe {
    const id = `${uid}_${month}_${year}`;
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
        handleFirestoreError(error, OperationType.GET, path);
      }
    );
  },

  // ─── CATEGORIES ────────────────────────────────────────────────────────────

  subscribeUserCategories(
    uid: string,
    onData: (categories: Category[]) => void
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
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
  },

  async addCustomCategory(
    uid: string,
    name: string,
    emoji: string
  ): Promise<Category> {
    const id = generateId();
    const path = `users/${uid}/categories/${id}`;
    const cat: Category = {
      id,
      name: clampStr(name, 20),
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
    const id = generateId();
    const path = `expenses/${id}`;
    const safeAmount = Math.min(Math.max(Number(input.amount), 0.01), MAX_EXPENSE_AMOUNT);
    const payload: Record<string, unknown> = {
      id,
      spaceType: input.spaceType,
      familyId: input.spaceType === SpaceType.FAMILY ? input.familyId : '',
      userId: input.userId,
      userName: clampStr(input.userName, 100) || 'Member',
      userEmoji: clampStr(input.userEmoji, 16) || 'avatar:family',
      categoryId: input.categoryId,
      categoryName: clampStr(input.categoryName, 30) || 'Other',
      categoryEmoji: clampStr(input.categoryEmoji, 16) || 'icon:tag',
      amount: safeAmount,
      note: clampStr(input.note, 100),
      month: input.month,
      year: input.year,
      createdAt: serverTimestamp(),
    };
    if (typeof input.spentAt === 'number' && input.spentAt > 0) {
      payload.spentAt = Math.min(input.spentAt, 4102444800000);
    }
    if (input.paymentMethod) {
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
    const path = `expenses/${id}`;
    const safeAmount = Math.min(Math.max(Number(patch.amount), 0.01), MAX_EXPENSE_AMOUNT);
    const data = {
      categoryId: patch.categoryId,
      categoryName: clampStr(patch.categoryName, 30) || 'Other',
      categoryEmoji: clampStr(patch.categoryEmoji, 16) || 'icon:tag',
      amount: safeAmount,
      note: clampStr(patch.note, 100),
      month: patch.month,
      year: patch.year,
      spentAt: Math.min(Math.max(patch.spentAt, 1), 4102444800000),
      ...(patch.paymentMethod ? { paymentMethod: patch.paymentMethod } : {}),
    };
    try {
      await updateDoc(doc(db, 'expenses', id), data);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteExpense(id: string): Promise<void> {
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
    if (!ownerOrFamilyId) return [];
    const q =
      spaceType === SpaceType.PERSONAL
        ? query(
            collection(db, path),
            where('spaceType', '==', SpaceType.PERSONAL),
            where('userId', '==', ownerOrFamilyId),
            where('month', '==', month),
            where('year', '==', year),
            limit(200)
          )
        : query(
            collection(db, path),
            where('spaceType', '==', SpaceType.FAMILY),
            where('familyId', '==', ownerOrFamilyId),
            where('month', '==', month),
            where('year', '==', year),
            limit(200)
          );
    try {
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => mapExpense(d.id, d.data()))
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
    const id = `${uid}_${month}_${year}`;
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
    if (!ownerOrFamilyId) return [];
    const q =
      spaceType === SpaceType.PERSONAL
        ? query(
            collection(db, path),
            where('spaceType', '==', SpaceType.PERSONAL),
            where('userId', '==', ownerOrFamilyId),
            limit(1000)
          )
        : query(
            collection(db, path),
            where('spaceType', '==', SpaceType.FAMILY),
            where('familyId', '==', ownerOrFamilyId),
            limit(1000)
          );
    try {
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => mapExpense(d.id, d.data()))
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
    onData: (expenses: Expense[]) => void
  ): Unsubscribe {
    const path = 'expenses';
    const q = query(
      collection(db, path),
      where('spaceType', '==', SpaceType.PERSONAL),
      where('userId', '==', uid),
      where('month', '==', month),
      where('year', '==', year),
      limit(200)
    );
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapExpense(d.id, d.data()))
          .sort((a, b) => b.date - a.date);
        onData(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
  },

  subscribeFamilyExpenses(
    familyId: string,
    month: number,
    year: number,
    onData: (expenses: Expense[]) => void
  ): Unsubscribe {
    const path = 'expenses';
    const q = query(
      collection(db, path),
      where('spaceType', '==', SpaceType.FAMILY),
      where('familyId', '==', familyId),
      where('month', '==', month),
      where('year', '==', year),
      limit(200)
    );
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapExpense(d.id, d.data()))
          .sort((a, b) => b.date - a.date);
        onData(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
  },
};
