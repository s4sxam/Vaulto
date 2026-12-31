import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  DocumentData,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  UpdateData,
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
  FamilyJoinRequest,
  FamilyMemberProfile,
  PaymentMethod,
  PublicProfile,
  SpaceType,
} from '../types/models';
import { DEFAULT_CATEGORIES, MAX_EXPENSE_AMOUNT } from '../utils/constants';
import { assertValidAmount } from '../domain/money';
import {
  clampInt,
  clampStr,
  isValidFirestoreId,
  isValidUsername,
  MAX_YEAR,
  MIN_YEAR,
  normalizeMemberProfile,
  normalizeUsernameInput,
  sanitizeEpochMs,
  sanitizeFirestoreId,
  sanitizePhotoUrl,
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
      const uname = normalizeUsernameInput(rec.username ?? '');
      out[k] = {
        name: typeof rec.name === 'string' && rec.name ? rec.name : 'Member',
        ...(isValidUsername(uname) ? { username: uname } : {}),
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
  const createdBy = typeof data.createdBy === 'string' ? data.createdBy : '';
  const members = Array.isArray(data.members)
    ? data.members.filter((m): m is string => typeof m === 'string')
    : [];
  const rawAdmins = Array.isArray(data.admins)
    ? data.admins.filter((a): a is string => typeof a === 'string')
    : [];
  const admins =
    rawAdmins.length > 0
      ? rawAdmins
      : createdBy && members.includes(createdBy)
      ? [createdBy]
      : members.length > 0
      ? [members[0]]
      : [];

  return {
    id: typeof data.id === 'string' ? data.id : id,
    name: typeof data.name === 'string' ? data.name : 'Family',
    createdBy,
    admins,
    members,
    memberProfiles: mapMemberProfiles(data.memberProfiles),
    monthlyBudget: typeof data.monthlyBudget === 'number' ? data.monthlyBudget : 0,
    createdAt: toEpochMs(data.createdAt),
  };
}

function mapJoinRequest(id: string, data: Record<string, unknown>): FamilyJoinRequest {
  const uname = normalizeUsernameInput(data.username ?? '');
  return {
    uid: typeof data.uid === 'string' ? data.uid : id,
    familyId: typeof data.familyId === 'string' ? data.familyId : '',
    name: typeof data.name === 'string' && data.name ? data.name : 'User',
    username: isValidUsername(uname) ? uname : '',
    emoji: typeof data.emoji === 'string' && data.emoji ? data.emoji : 'avatar:family',
    photoUrl: sanitizePhotoUrl(data.photoUrl),
    status: 'PENDING',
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

export type RequestJoinOutcome =
  | { status: 'requested'; familyName: string; familyId: string }
  | { status: 'already_requested'; familyName: string; familyId: string }
  | { status: 'already_member'; family: FamilyGroup }
  | { status: 'not_found' }
  | { status: 'full' };

export const budgetRepository = {
  // ─── FAMILY GROUP & RBAC ───────────────────────────────────────────────────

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
    const safeBudget = assertValidAmount(budget, {
      min: 1,
      max: 10_000_000,
      label: 'Family monthly budget',
    });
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
      admins: [creatorUid],
      members: [creatorUid],
      memberProfiles,
      monthlyBudget: safeBudget,
      createdAt: serverTimestamp(),
    });
    batch.update(userRef, { familyId, pendingFamilyId: '' });

    try {
      await batch.commit();
      return {
        id: familyId,
        name: safeName,
        createdBy: creatorUid,
        admins: [creatorUid],
        members: [creatorUid],
        memberProfiles,
        monthlyBudget: safeBudget,
        createdAt: Date.now(),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `families/${familyId}`);
    }
  },

  async requestJoinFamily(input: {
    uid: string;
    familyId: string;
    name: string;
    username: string;
    emoji: string;
    photoUrl: string;
  }): Promise<RequestJoinOutcome> {
    const trimmed = input.familyId.trim();
    if (!isValidFirestoreId(trimmed)) return { status: 'not_found' };

    const familyRef = doc(db, 'families', trimmed);
    const userRef = doc(db, 'users', input.uid);
    const reqRef = doc(db, 'families', trimmed, 'joinRequests', input.uid);

    try {
      const famSnap = await getDoc(familyRef);
      if (!famSnap.exists()) return { status: 'not_found' };

      const family = mapFamily(trimmed, famSnap.data());

      // If user is already approved/added by admin, re-link directly
      if (family.members.includes(input.uid)) {
        await updateDoc(userRef, { familyId: trimmed, pendingFamilyId: '' });
        return { status: 'already_member', family };
      }

      if (family.members.length >= 20) {
        return { status: 'full' };
      }

      const existingReq = await getDoc(reqRef).catch(() => null);
      if (existingReq?.exists()) {
        await updateDoc(userRef, { pendingFamilyId: trimmed });
        return { status: 'already_requested', familyName: family.name, familyId: trimmed };
      }

      const cleanUsername = normalizeUsernameInput(input.username);
      const batch = writeBatch(db);
      batch.set(reqRef, {
        uid: input.uid,
        familyId: trimmed,
        name: clampStr(input.name, 100) || 'Member',
        username: isValidUsername(cleanUsername) ? cleanUsername : '',
        emoji: clampStr(input.emoji, 16) || 'avatar:family',
        photoUrl: sanitizePhotoUrl(input.photoUrl),
        status: 'PENDING',
        createdAt: serverTimestamp(),
      });
      batch.update(userRef, { pendingFamilyId: trimmed });
      await batch.commit();

      return { status: 'requested', familyName: family.name, familyId: trimmed };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `families/${trimmed}/joinRequests/${input.uid}`);
    }
  },

  async checkPendingJoinRequest(
    familyId: string,
    uid: string
  ): Promise<{ exists: boolean; familyName: string }> {
    const trimmed = familyId.trim();
    if (!isValidFirestoreId(trimmed) || !isValidFirestoreId(uid)) {
      return { exists: false, familyName: '' };
    }
    try {
      const [famSnap, reqSnap] = await Promise.all([
        getDoc(doc(db, 'families', trimmed)),
        getDoc(doc(db, 'families', trimmed, 'joinRequests', uid)),
      ]);
      return {
        exists: famSnap.exists() && reqSnap.exists(),
        familyName: famSnap.exists() ? String(famSnap.data()?.name || 'Family') : '',
      };
    } catch {
      return { exists: false, familyName: '' };
    }
  },

  async cancelJoinRequest(familyId: string, uid: string): Promise<void> {
    const trimmed = familyId.trim();
    if (!isValidFirestoreId(trimmed) || !isValidFirestoreId(uid)) return;
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'families', trimmed, 'joinRequests', uid));
      batch.update(doc(db, 'users', uid), { pendingFamilyId: '' });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `families/${trimmed}/joinRequests/${uid}`);
    }
  },

  subscribeJoinRequests(
    familyId: string,
    onData: (requests: FamilyJoinRequest[]) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    if (!isValidFirestoreId(familyId)) {
      onData([]);
      return () => {};
    }
    const path = `families/${familyId}/joinRequests`;
    const q = query(collection(db, 'families', familyId, 'joinRequests'), limit(30));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapJoinRequest(d.id, d.data()))
          .sort((a, b) => b.createdAt - a.createdAt);
        onData(list);
      },
      (error) => {
        forwardSnapshotError(error, OperationType.LIST, path, onError);
      }
    );
  },

  async approveJoinRequest(familyId: string, req: FamilyJoinRequest): Promise<void> {
    if (!isValidFirestoreId(familyId) || !isValidFirestoreId(req.uid)) return;
    const famRef = doc(db, 'families', familyId);
    const reqRef = doc(db, 'families', familyId, 'joinRequests', req.uid);
    try {
      await runTransaction(db, async (tx) => {
        const famSnap = await tx.get(famRef);
        if (!famSnap.exists()) throw new Error('Family group not found.');
        const fam = mapFamily(familyId, famSnap.data());
        if (fam.members.length >= 20 && !fam.members.includes(req.uid)) {
          throw new Error('Family group has reached the 20-member limit.');
        }

        if (!fam.members.includes(req.uid)) {
          const hasProfileEntry = Boolean(fam.memberProfiles?.[req.uid]);
          if (hasProfileEntry) {
            tx.update(famRef, { members: arrayUnion(req.uid) });
          } else {
            tx.update(famRef, {
              members: arrayUnion(req.uid),
              [`memberProfiles.${req.uid}`]: normalizeMemberProfile({
                name: req.name,
                username: req.username,
                emoji: req.emoji,
              }),
            });
          }
        }
        tx.delete(reqRef);
      });
    } catch (error) {
      if (
        error instanceof Error &&
        (error.message.includes('Family group not found') ||
          error.message.includes('20-member limit'))
      ) {
        throw error;
      }
      handleFirestoreError(error, OperationType.UPDATE, `families/${familyId}`);
    }
  },

  async rejectJoinRequest(familyId: string, requestUid: string): Promise<void> {
    if (!isValidFirestoreId(familyId) || !isValidFirestoreId(requestUid)) return;
    const path = `families/${familyId}/joinRequests/${requestUid}`;
    try {
      await deleteDoc(doc(db, 'families', familyId, 'joinRequests', requestUid));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async addMemberDirectly(familyId: string, target: PublicProfile): Promise<'added' | 'already_member' | 'full'> {
    if (!isValidFirestoreId(familyId) || !isValidFirestoreId(target.uid)) {
      throw new Error('Invalid family or member ID.');
    }
    const famRef = doc(db, 'families', familyId);
    const reqRef = doc(db, 'families', familyId, 'joinRequests', target.uid);
    try {
      return await runTransaction(db, async (tx) => {
        const famSnap = await tx.get(famRef);
        if (!famSnap.exists()) throw new Error('Family group not found.');
        const fam = mapFamily(familyId, famSnap.data());
        if (fam.members.includes(target.uid)) {
          return 'already_member';
        }
        if (fam.members.length >= 20) {
          return 'full';
        }
        const reqSnap = await tx.get(reqRef);
        const hasProfileEntry = Boolean(fam.memberProfiles?.[target.uid]);
        if (hasProfileEntry) {
          tx.update(famRef, { members: arrayUnion(target.uid) });
        } else {
          tx.update(famRef, {
            members: arrayUnion(target.uid),
            [`memberProfiles.${target.uid}`]: normalizeMemberProfile({
              name: target.name,
              username: target.username,
              emoji: target.emoji,
            }),
          });
        }
        if (reqSnap.exists()) {
          tx.delete(reqRef);
        }
        return 'added';
      });
    } catch (error) {
      if (error instanceof Error && error.message.includes('Family group not found')) {
        throw error;
      }
      handleFirestoreError(error, OperationType.UPDATE, `families/${familyId}`);
    }
  },

  async updateFamilyAdmins(familyId: string, nextAdmins: string[]): Promise<void> {
    if (!isValidFirestoreId(familyId)) return;
    const uniqueAdmins = Array.from(
      new Set(nextAdmins.filter((u) => isValidFirestoreId(u)))
    ).slice(0, 20);
    if (uniqueAdmins.length === 0) {
      throw new Error('A family must keep at least one admin.');
    }
    const path = `families/${familyId}`;
    try {
      await updateDoc(doc(db, 'families', familyId), { admins: uniqueAdmins });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async removeMember(familyId: string, targetUid: string): Promise<void> {
    if (!isValidFirestoreId(familyId) || !isValidFirestoreId(targetUid)) return;
    const famRef = doc(db, 'families', familyId);
    const path = `families/${familyId}`;
    try {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(famRef);
        if (!snap.exists()) return;
        const fam = mapFamily(familyId, snap.data());
        if (!fam.members.includes(targetUid)) return;

        const nextMembers = fam.members.filter((m) => m !== targetUid);
        const nextAdmins = fam.admins.filter((a) => a !== targetUid);
        if (nextMembers.length > 0 && nextAdmins.length === 0) {
          throw new Error('Switch or assign another member as Admin before removing the last admin.');
        }

        const rawProfiles = snap.data()?.memberProfiles;
        const hasProfileEntry =
          typeof rawProfiles === 'object' &&
          rawProfiles !== null &&
          !Array.isArray(rawProfiles) &&
          targetUid in (rawProfiles as Record<string, unknown>);

        const patch: UpdateData<DocumentData> = {
          members: nextMembers,
          admins: nextAdmins,
        };
        if (hasProfileEntry) {
          patch[`memberProfiles.${targetUid}`] = deleteField();
        }
        tx.update(famRef, patch);
      });
    } catch (error) {
      if (error instanceof Error && error.message.includes('last admin')) {
        throw error;
      }
      handleFirestoreError(error, OperationType.UPDATE, path);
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
    const userRef = doc(db, 'users', uid);
    try {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(familyRef);
        const data = snap.exists() ? snap.data() : null;
        const fam = data ? mapFamily(familyId, data) : null;

        if (fam) {
          const nextMembers = fam.members.filter((m) => m !== uid);
          const nextAdmins = fam.admins.filter((a) => a !== uid);
          if (nextMembers.length > 0 && nextAdmins.length === 0) {
            throw new Error(
              'You are the only Admin. Switch or promote another member to Admin before leaving.'
            );
          }

          const hasProfileEntry =
            typeof data?.memberProfiles === 'object' &&
            data?.memberProfiles !== null &&
            !Array.isArray(data?.memberProfiles) &&
            uid in (data.memberProfiles as Record<string, unknown>);

          const patch: UpdateData<DocumentData> = {
            members: arrayRemove(uid),
            admins: nextAdmins,
          };
          if (hasProfileEntry) {
            patch[`memberProfiles.${uid}`] = deleteField();
          }
          tx.update(familyRef, patch);
        }
        tx.update(userRef, { familyId: '', pendingFamilyId: '' });
      });
    } catch (error) {
      if (error instanceof Error && error.message.includes('only Admin')) {
        throw error;
      }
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

  subscribeUserFamilies(
    uid: string,
    onData: (family: FamilyGroup | null) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    if (!isValidFirestoreId(uid)) {
      onData(null);
      return () => {};
    }
    const path = 'families';
    const q = query(
      collection(db, 'families'),
      where('members', 'array-contains', uid),
      limit(1)
    );
    return onSnapshot(
      q,
      (snap) => {
        if (snap.empty) {
          onData(null);
          return;
        }
        const first = snap.docs[0];
        onData(mapFamily(first.id, first.data()));
      },
      (error) => {
        forwardSnapshotError(error, OperationType.LIST, path, onError);
      }
    );
  },

  async updateFamilyBudget(familyId: string, budget: number): Promise<void> {
    if (!isValidFirestoreId(familyId)) return;
    const path = `families/${familyId}`;
    const safeBudget = assertValidAmount(budget, {
      min: 1,
      max: 10_000_000,
      label: 'Family monthly budget',
    });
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
    const safeAmount = assertValidAmount(amount, {
      min: 1,
      max: 10_000_000,
      label: 'Monthly budget',
    });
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
    const safeAmount = assertValidAmount(input.amount, {
      min: 0.01,
      max: MAX_EXPENSE_AMOUNT,
      label: 'Expense amount',
    });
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

  async addExpensesBatch(
    items: readonly {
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
    }[]
  ): Promise<void> {
    if (items.length === 0) return;
    if (items.length > 50) {
      throw new Error('Cannot save more than 50 split lines in a single batch.');
    }
    const batch = writeBatch(db);
    const nowYear = new Date().getFullYear();

    for (const input of items) {
      const safeFamilyId =
        input.spaceType === SpaceType.FAMILY ? input.familyId.trim() : '';
      if (input.spaceType === SpaceType.FAMILY && !isValidFirestoreId(safeFamilyId)) {
        throw new Error('Join or create a family space before adding a family expense.');
      }
      const id = generateId();
      const safeAmount = assertValidAmount(input.amount, {
        min: 0.01,
        max: MAX_EXPENSE_AMOUNT,
        label: 'Split expense amount',
      });
      const payload: Record<string, unknown> = {
        id,
        spaceType: input.spaceType === SpaceType.FAMILY ? SpaceType.FAMILY : SpaceType.PERSONAL,
        familyId: safeFamilyId,
        userId: input.userId,
        userName: clampStr(input.userName, 100) || 'Member',
        userEmoji: clampStr(input.userEmoji, 16) || 'avatar:family',
        categoryId: sanitizeFirestoreId(input.categoryId, 'other'),
        categoryName: clampStr(input.categoryName, 30) || 'Other',
        categoryEmoji: clampStr(input.categoryEmoji, 16) || 'icon:tag',
        amount: safeAmount,
        note: clampStr(input.note, 100),
        month: clampInt(input.month, 1, 12, 1),
        year: clampInt(input.year, MIN_YEAR, MAX_YEAR, nowYear),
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
      batch.set(doc(db, 'expenses', id), payload);
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'expenses');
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
    const safeAmount = assertValidAmount(patch.amount, {
      min: 0.01,
      max: MAX_EXPENSE_AMOUNT,
      label: 'Expense amount',
    });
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
