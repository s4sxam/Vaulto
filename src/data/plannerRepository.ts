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
import {
  FuturePlan,
  PlanPriority,
  Reminder,
  ReminderFrequency,
  SavingsVault,
  SpaceType,
  VaultActivity,
} from '../types/models';
import { assertValidAmount } from '../domain/money';
import { MAX_VAULT_ACTIVITY } from '../domain/vaults';
import {
  clampInt,
  clampStr,
  isValidFirestoreId,
  sanitizeEpochMs,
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

function sanitizeFrequency(freq: ReminderFrequency): ReminderFrequency {
  return freq === 'WEEKLY' || freq === 'ONCE' ? freq : 'MONTHLY';
}

function sanitizePriority(prio: PlanPriority): PlanPriority {
  return prio === 'HIGH' || prio === 'LOW' ? prio : 'MEDIUM';
}

function mapReminder(id: string, data: Record<string, unknown>): Reminder {
  const freq = data.frequency;
  const validFreq: ReminderFrequency =
    freq === 'WEEKLY' || freq === 'ONCE' ? freq : 'MONTHLY';
  return {
    id: typeof data.id === 'string' ? data.id : id,
    title: typeof data.title === 'string' ? data.title : 'Bill',
    amount: typeof data.amount === 'number' ? data.amount : 0,
    dueDay:
      typeof data.dueDay === 'number'
        ? Math.min(Math.max(Math.round(data.dueDay), 1), 31)
        : 1,
    frequency: validFreq,
    categoryName:
      typeof data.categoryName === 'string' ? data.categoryName : 'Bills',
    categoryEmoji:
      typeof data.categoryEmoji === 'string' ? data.categoryEmoji : 'icon:bolt',
    note: typeof data.note === 'string' ? data.note : '',
    lastPaidMonth:
      typeof data.lastPaidMonth === 'string' ? data.lastPaidMonth : '',
    ...(typeof data.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.dueDate)
      ? { dueDate: data.dueDate }
      : {}),
    ...(Array.isArray(data.paidOccurrenceKeys)
      ? {
          paidOccurrenceKeys: data.paidOccurrenceKeys
            .filter((k): k is string => typeof k === 'string' && k.length <= 20)
            .slice(-60),
        }
      : {}),
    ...(Array.isArray(data.skippedOccurrenceKeys)
      ? {
          skippedOccurrenceKeys: data.skippedOccurrenceKeys
            .filter((k): k is string => typeof k === 'string' && k.length <= 20)
            .slice(-60),
        }
      : {}),
    ...(typeof data.completed === 'boolean' ? { completed: data.completed } : {}),
    createdAt: toEpochMs(data.createdAt),
  };
}

function mapPlan(id: string, data: Record<string, unknown>): FuturePlan {
  const prio = data.priority;
  const validPrio: PlanPriority =
    prio === 'HIGH' || prio === 'LOW' ? prio : 'MEDIUM';
  return {
    id: typeof data.id === 'string' ? data.id : id,
    title: typeof data.title === 'string' ? data.title : 'Goal',
    targetAmount:
      typeof data.targetAmount === 'number' ? data.targetAmount : 0,
    savedAmount: typeof data.savedAmount === 'number' ? data.savedAmount : 0,
    monthlySave: typeof data.monthlySave === 'number' ? data.monthlySave : 0,
    priority: validPrio,
    targetDate: typeof data.targetDate === 'string' ? data.targetDate : '',
    categoryName:
      typeof data.categoryName === 'string' ? data.categoryName : 'Shopping',
    categoryEmoji:
      typeof data.categoryEmoji === 'string'
        ? data.categoryEmoji
        : 'icon:shopping',
    note: typeof data.note === 'string' ? data.note : '',
    purchased: Boolean(data.purchased),
    createdAt: toEpochMs(data.createdAt),
  };
}

function sanitizeAccentHex(hex: string): string {
  return /^#[0-9A-Fa-f]{6}$/.test(hex) ? hex : '#1B8A4E';
}

function sanitizeVaultActivityList(raw: unknown): VaultActivity[] {
  if (!Array.isArray(raw)) return [];
  const items: VaultActivity[] = [];
  for (const entry of raw.slice(0, MAX_VAULT_ACTIVITY)) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const id = typeof obj.id === 'string' && isValidFirestoreId(obj.id) ? obj.id : generateId();
    const type = obj.type === 'WITHDRAW' ? 'WITHDRAW' : 'DEPOSIT';
    const amount = typeof obj.amount === 'number' && Number.isFinite(obj.amount) && obj.amount > 0
      ? obj.amount
      : 0;
    if (amount <= 0) continue;
    items.push({
      id,
      type,
      amount,
      note: clampStr(typeof obj.note === 'string' ? obj.note : '', 60),
      createdAt: sanitizeEpochMs(typeof obj.createdAt === 'number' ? obj.createdAt : Date.now()),
    });
  }
  return items;
}

function mapVault(id: string, data: Record<string, unknown>): SavingsVault {
  const spaceType = data.spaceType === SpaceType.FAMILY ? SpaceType.FAMILY : SpaceType.PERSONAL;
  return {
    id: typeof data.id === 'string' ? data.id : id,
    title: typeof data.title === 'string' ? data.title : 'Savings Vault',
    targetAmount: typeof data.targetAmount === 'number' ? data.targetAmount : 0,
    currentAmount: typeof data.currentAmount === 'number' ? data.currentAmount : 0,
    monthlyTarget: typeof data.monthlyTarget === 'number' ? data.monthlyTarget : 0,
    categoryEmoji:
      typeof data.categoryEmoji === 'string' ? data.categoryEmoji : 'icon:tag',
    accentColor:
      typeof data.accentColor === 'string'
        ? sanitizeAccentHex(data.accentColor)
        : '#1B8A4E',
    spaceType,
    targetDate: typeof data.targetDate === 'string' ? data.targetDate : '',
    locked: Boolean(data.locked),
    note: typeof data.note === 'string' ? data.note : '',
    recentActivity: sanitizeVaultActivityList(data.recentActivity),
    createdAt: toEpochMs(data.createdAt),
  };
}

export const plannerRepository = {
  // ─── REMINDERS ─────────────────────────────────────────────────────────────

  subscribeReminders(
    uid: string,
    onData: (reminders: Reminder[]) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    const path = `users/${uid}/reminders`;
    const q = query(collection(db, 'users', uid, 'reminders'), limit(100));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapReminder(d.id, d.data()))
          .sort((a, b) => a.dueDay - b.dueDay);
        onData(list);
      },
      (error) => {
        forwardSnapshotError(error, OperationType.LIST, path, onError);
      }
    );
  },

  async addReminder(
    uid: string,
    input: {
      title: string;
      amount: number;
      dueDay: number;
      frequency: ReminderFrequency;
      categoryName: string;
      categoryEmoji: string;
      note: string;
    }
  ): Promise<void> {
    const id = generateId();
    const path = `users/${uid}/reminders/${id}`;
    const safeAmount = assertValidAmount(input.amount, {
      min: 0.01,
      max: 10_000_000,
      label: 'Reminder amount',
    });
    const safeDay = clampInt(input.dueDay, 1, 31, 1);
    const payload = {
      id,
      title: clampStr(input.title, 40) || 'Bill Reminder',
      amount: safeAmount,
      dueDay: safeDay,
      frequency: sanitizeFrequency(input.frequency),
      categoryName: clampStr(input.categoryName, 30) || 'Bills',
      categoryEmoji: clampStr(input.categoryEmoji, 16) || 'icon:bolt',
      note: clampStr(input.note, 100),
      lastPaidMonth: '',
      createdAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'users', uid, 'reminders', id), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async setReminderPaidMonth(
    uid: string,
    reminderId: string,
    monthKey: string
  ): Promise<void> {
    if (!isValidFirestoreId(reminderId)) return;
    const path = `users/${uid}/reminders/${reminderId}`;
    const validKey = /^(([1-9]|1[0-2])-[0-9]{4})?$/.test(monthKey)
      ? monthKey
      : '';
    try {
      await updateDoc(doc(db, 'users', uid, 'reminders', reminderId), {
        lastPaidMonth: validKey,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async setReminderOccurrenceState(
    uid: string,
    reminderId: string,
    patch: {
      lastPaidMonth: string;
      paidOccurrenceKeys: string[];
      skippedOccurrenceKeys: string[];
      completed: boolean;
    }
  ): Promise<void> {
    if (!isValidFirestoreId(reminderId)) return;
    const path = `users/${uid}/reminders/${reminderId}`;
    const validLegacyKey = /^(([1-9]|1[0-2])-[0-9]{4})?$/.test(patch.lastPaidMonth)
      ? patch.lastPaidMonth
      : '';
    const safePaid = patch.paidOccurrenceKeys
      .filter((k) => typeof k === 'string' && /^[a-zA-Z0-9_-]{1,20}$/.test(k))
      .slice(-60);
    const safeSkipped = patch.skippedOccurrenceKeys
      .filter((k) => typeof k === 'string' && /^[a-zA-Z0-9_-]{1,20}$/.test(k))
      .slice(-60);
    try {
      await updateDoc(doc(db, 'users', uid, 'reminders', reminderId), {
        lastPaidMonth: validLegacyKey,
        paidOccurrenceKeys: safePaid,
        skippedOccurrenceKeys: safeSkipped,
        completed: Boolean(patch.completed),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async updateReminder(
    uid: string,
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
  ): Promise<void> {
    if (!isValidFirestoreId(reminderId)) return;
    const path = `users/${uid}/reminders/${reminderId}`;
    const safeAmount = assertValidAmount(input.amount, {
      min: 0.01,
      max: 10_000_000,
      label: 'Reminder amount',
    });
    const safeDay = clampInt(input.dueDay, 1, 31, 1);
    try {
      await updateDoc(doc(db, 'users', uid, 'reminders', reminderId), {
        title: clampStr(input.title, 40) || 'Bill Reminder',
        amount: safeAmount,
        dueDay: safeDay,
        frequency: sanitizeFrequency(input.frequency),
        categoryName: clampStr(input.categoryName, 30) || 'Bills',
        categoryEmoji: clampStr(input.categoryEmoji, 16) || 'icon:bolt',
        note: clampStr(input.note, 100),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteReminder(uid: string, reminderId: string): Promise<void> {
    if (!isValidFirestoreId(reminderId)) return;
    const path = `users/${uid}/reminders/${reminderId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'reminders', reminderId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // ─── FUTURE BUY PLANS ──────────────────────────────────────────────────────

  subscribePlans(
    uid: string,
    onData: (plans: FuturePlan[]) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    const path = `users/${uid}/plans`;
    const q = query(collection(db, 'users', uid, 'plans'), limit(100));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapPlan(d.id, d.data()))
          .sort((a, b) => {
            if (a.purchased !== b.purchased) return a.purchased ? 1 : -1;
            const rank = { HIGH: 0, MEDIUM: 1, LOW: 2 };
            if (rank[a.priority] !== rank[b.priority]) {
              return rank[a.priority] - rank[b.priority];
            }
            return b.createdAt - a.createdAt;
          });
        onData(list);
      },
      (error) => {
        forwardSnapshotError(error, OperationType.LIST, path, onError);
      }
    );
  },

  async addPlan(
    uid: string,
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
  ): Promise<void> {
    const id = generateId();
    const path = `users/${uid}/plans/${id}`;
    const safeTarget = assertValidAmount(input.targetAmount, {
      min: 1,
      max: 100_000_000,
      label: 'Target amount',
    });
    const safeSaved = assertValidAmount(input.savedAmount, {
      min: 0,
      max: 100_000_000,
      label: 'Saved amount',
    });
    const safeMonthly = assertValidAmount(input.monthlySave, {
      min: 0,
      max: 10_000_000,
      label: 'Monthly save amount',
    });
    const safeDate = /^[0-9]{4}-(0[1-9]|1[0-2])$/.test(input.targetDate)
      ? input.targetDate
      : '';
    const payload = {
      id,
      title: clampStr(input.title, 40) || 'Future Purchase',
      targetAmount: safeTarget,
      savedAmount: safeSaved,
      monthlySave: safeMonthly,
      priority: sanitizePriority(input.priority),
      targetDate: safeDate,
      categoryName: clampStr(input.categoryName, 30) || 'Shopping',
      categoryEmoji: clampStr(input.categoryEmoji, 16) || 'icon:shopping',
      note: clampStr(input.note, 100),
      purchased: false,
      createdAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'users', uid, 'plans', id), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async updatePlanSaved(
    uid: string,
    planId: string,
    savedAmount: number
  ): Promise<void> {
    if (!isValidFirestoreId(planId)) return;
    const path = `users/${uid}/plans/${planId}`;
    const safeSaved = assertValidAmount(savedAmount, {
      min: 0,
      max: 100_000_000,
      label: 'Saved amount',
    });
    try {
      await updateDoc(doc(db, 'users', uid, 'plans', planId), {
        savedAmount: safeSaved,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async markPlanPurchased(
    uid: string,
    planId: string,
    purchased: boolean,
    savedAmount?: number
  ): Promise<void> {
    if (!isValidFirestoreId(planId)) return;
    const path = `users/${uid}/plans/${planId}`;
    const patch: { purchased: boolean; savedAmount?: number } = {
      purchased: Boolean(purchased),
    };
    if (typeof savedAmount === 'number') {
      patch.savedAmount = assertValidAmount(savedAmount, {
        min: 0,
        max: 100_000_000,
        label: 'Saved amount',
      });
    }
    try {
      await updateDoc(doc(db, 'users', uid, 'plans', planId), patch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async updatePlan(
    uid: string,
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
  ): Promise<void> {
    if (!isValidFirestoreId(planId)) return;
    const path = `users/${uid}/plans/${planId}`;
    const safeTarget = assertValidAmount(input.targetAmount, {
      min: 1,
      max: 100_000_000,
      label: 'Target amount',
    });
    const safeSaved = assertValidAmount(input.savedAmount, {
      min: 0,
      max: 100_000_000,
      label: 'Saved amount',
    });
    const safeMonthly = assertValidAmount(input.monthlySave, {
      min: 0,
      max: 10_000_000,
      label: 'Monthly save amount',
    });
    const safeDate = /^[0-9]{4}-(0[1-9]|1[0-2])$/.test(input.targetDate)
      ? input.targetDate
      : '';
    try {
      await updateDoc(doc(db, 'users', uid, 'plans', planId), {
        title: clampStr(input.title, 40) || 'Future Purchase',
        targetAmount: safeTarget,
        savedAmount: safeSaved,
        monthlySave: safeMonthly,
        priority: sanitizePriority(input.priority),
        targetDate: safeDate,
        categoryName: clampStr(input.categoryName, 30) || 'Shopping',
        categoryEmoji: clampStr(input.categoryEmoji, 16) || 'icon:shopping',
        note: clampStr(input.note, 100),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deletePlan(uid: string, planId: string): Promise<void> {
    if (!isValidFirestoreId(planId)) return;
    const path = `users/${uid}/plans/${planId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'plans', planId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // ─── SAVINGS VAULTS & GOAL BUCKETS ─────────────────────────────────────────

  subscribeVaults(
    uid: string,
    onData: (vaults: SavingsVault[]) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    const path = `users/${uid}/vaults`;
    const q = query(collection(db, 'users', uid, 'vaults'), limit(100));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapVault(d.id, d.data()))
          .sort((a, b) => {
            const aDone = a.targetAmount > 0 && a.currentAmount >= a.targetAmount;
            const bDone = b.targetAmount > 0 && b.currentAmount >= b.targetAmount;
            if (aDone !== bDone) return aDone ? 1 : -1;
            return b.createdAt - a.createdAt;
          });
        onData(list);
      },
      (error) => {
        forwardSnapshotError(error, OperationType.LIST, path, onError);
      }
    );
  },

  async addVault(
    uid: string,
    input: {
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
    }
  ): Promise<void> {
    const id = generateId();
    const path = `users/${uid}/vaults/${id}`;
    const safeTarget = assertValidAmount(input.targetAmount, {
      min: 1,
      max: 100_000_000,
      label: 'Vault target',
    });
    const safeCurrent = assertValidAmount(input.currentAmount, {
      min: 0,
      max: 100_000_000,
      label: 'Initial balance',
    });
    const safeMonthly = assertValidAmount(input.monthlyTarget, {
      min: 0,
      max: 10_000_000,
      label: 'Monthly goal',
    });
    const safeDate = /^[0-9]{4}-(0[1-9]|1[0-2])$/.test(input.targetDate)
      ? input.targetDate
      : '';
    const initialActivity: VaultActivity[] =
      safeCurrent > 0
        ? [
            {
              id: generateId(),
              type: 'DEPOSIT',
              amount: safeCurrent,
              note: 'Opening balance',
              createdAt: sanitizeEpochMs(Date.now()),
            },
          ]
        : [];
    const payload = {
      id,
      title: clampStr(input.title, 40) || 'Savings Vault',
      targetAmount: safeTarget,
      currentAmount: safeCurrent,
      monthlyTarget: safeMonthly,
      categoryEmoji: clampStr(input.categoryEmoji, 16) || 'icon:tag',
      accentColor: sanitizeAccentHex(input.accentColor),
      spaceType: input.spaceType === SpaceType.FAMILY ? SpaceType.FAMILY : SpaceType.PERSONAL,
      targetDate: safeDate,
      locked: Boolean(input.locked),
      note: clampStr(input.note, 100),
      recentActivity: initialActivity,
      createdAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'users', uid, 'vaults', id), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async updateVault(
    uid: string,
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
  ): Promise<void> {
    if (!isValidFirestoreId(vaultId)) return;
    const path = `users/${uid}/vaults/${vaultId}`;
    const safeTarget = assertValidAmount(input.targetAmount, {
      min: 1,
      max: 100_000_000,
      label: 'Vault target',
    });
    const safeMonthly = assertValidAmount(input.monthlyTarget, {
      min: 0,
      max: 10_000_000,
      label: 'Monthly goal',
    });
    const safeDate = /^[0-9]{4}-(0[1-9]|1[0-2])$/.test(input.targetDate)
      ? input.targetDate
      : '';
    try {
      await updateDoc(doc(db, 'users', uid, 'vaults', vaultId), {
        title: clampStr(input.title, 40) || 'Savings Vault',
        targetAmount: safeTarget,
        monthlyTarget: safeMonthly,
        categoryEmoji: clampStr(input.categoryEmoji, 16) || 'icon:tag',
        accentColor: sanitizeAccentHex(input.accentColor),
        spaceType: input.spaceType === SpaceType.FAMILY ? SpaceType.FAMILY : SpaceType.PERSONAL,
        targetDate: safeDate,
        locked: Boolean(input.locked),
        note: clampStr(input.note, 100),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async transactVault(
    uid: string,
    vaultId: string,
    nextAmount: number,
    nextActivity: readonly VaultActivity[]
  ): Promise<void> {
    if (!isValidFirestoreId(vaultId)) return;
    const path = `users/${uid}/vaults/${vaultId}`;
    const safeAmount = assertValidAmount(nextAmount, {
      min: 0,
      max: 100_000_000,
      label: 'Vault balance',
    });
    const safeActivity = sanitizeVaultActivityList(nextActivity);
    try {
      await updateDoc(doc(db, 'users', uid, 'vaults', vaultId), {
        currentAmount: safeAmount,
        recentActivity: safeActivity,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteVault(uid: string, vaultId: string): Promise<void> {
    if (!isValidFirestoreId(vaultId)) return;
    const path = `users/${uid}/vaults/${vaultId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'vaults', vaultId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },
};
