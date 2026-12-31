import { signInWithPopup, signOut as firebaseSignOut, User } from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, googleProvider } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import { UserProfile } from '../types/models';
import { clampStr } from '../utils/firestoreSanitizers';

const PROFILE_AVATARS = [
  'avatar:user',
  'avatar:shield',
  'avatar:compass',
  'avatar:star',
  'avatar:sparkles',
  'avatar:leaf',
];

function pickAvatarKey(name: string): string {
  return PROFILE_AVATARS[name.length % PROFILE_AVATARS.length];
}

function toEpochMs(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return Date.now();
}

export function mapUserProfile(uid: string, data: Record<string, unknown>): UserProfile {
  return {
    uid: typeof data.uid === 'string' ? data.uid : uid,
    name: typeof data.name === 'string' && data.name ? data.name : 'Family Member',
    email: typeof data.email === 'string' ? data.email : '',
    photoUrl: typeof data.photoUrl === 'string' ? data.photoUrl : '',
    familyId: typeof data.familyId === 'string' ? data.familyId : '',
    emoji: typeof data.emoji === 'string' && data.emoji ? data.emoji : 'avatar:user',
    createdAt: toEpochMs(data.createdAt),
  };
}

export type GoogleSignInOutcome =
  | { status: 'success'; user: User }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

// Deduplicate concurrent ensureUserProfile calls triggered by signInWithPopup + onAuthStateChanged
const inFlightProfileEnsures = new Map<string, Promise<UserProfile>>();

export const authRepository = {
  async signInWithGoogle(): Promise<GoogleSignInOutcome> {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      await this.ensureUserProfile(user);
      return { status: 'success', user };
    } catch (error: unknown) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        return { status: 'cancelled' };
      }
      if (code === 'auth/popup-blocked') {
        return {
          status: 'error',
          message: 'Pop-up was blocked by your browser. Please allow pop-ups and try again.',
        };
      }
      if (code === 'auth/unauthorized-domain') {
        return {
          status: 'error',
          message: 'This domain is not authorized for Google Sign-In in Firebase Console.',
        };
      }
      if (error instanceof Error && error.message.includes('verify your email')) {
        return {
          status: 'error',
          message: error.message,
        };
      }
      console.error('Google Sign-In failed:', error);
      return {
        status: 'error',
        message: 'Sign-in failed. Please try again.',
      };
    }
  },

  async ensureUserProfile(user: User): Promise<UserProfile> {
    const existingPromise = inFlightProfileEnsures.get(user.uid);
    if (existingPromise) {
      return existingPromise;
    }

    const promise = (async (): Promise<UserProfile> => {
      const path = `users/${user.uid}`;
      const ref = doc(db, 'users', user.uid);
      const displayName = clampStr(user.displayName || 'Family Member', 100) || 'Family Member';
      const email = clampStr(user.email || '', 200);
      const photoUrl = clampStr(user.photoURL || '', 500);

      try {
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          if (!user.emailVerified) {
            throw new Error(
              'Please verify your email address with Google before creating a Vaulto profile.'
            );
          }
          const emoji = pickAvatarKey(displayName);
          await setDoc(ref, {
            uid: user.uid,
            name: displayName,
            email,
            photoUrl,
            familyId: '',
            emoji,
            createdAt: serverTimestamp(),
          });
          return {
            uid: user.uid,
            name: displayName,
            email,
            photoUrl,
            familyId: '',
            emoji,
            createdAt: Date.now(),
          };
        }

        const existing = mapUserProfile(user.uid, snap.data());
        if (
          user.emailVerified &&
          (existing.name !== displayName ||
            existing.email !== email ||
            existing.photoUrl !== photoUrl)
        ) {
          await updateDoc(ref, {
            name: displayName,
            email,
            photoUrl,
          });
          return { ...existing, name: displayName, email, photoUrl };
        }
        return existing;
      } catch (error) {
        if (error instanceof Error && error.message.includes('verify your email')) {
          throw error;
        }
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    })();

    inFlightProfileEnsures.set(user.uid, promise);
    try {
      return await promise;
    } finally {
      inFlightProfileEnsures.delete(user.uid);
    }
  },

  async getUserProfile(uid: string): Promise<UserProfile | null> {
    const path = `users/${uid}`;
    try {
      const snap = await getDoc(doc(db, 'users', uid));
      if (!snap.exists()) return null;
      return mapUserProfile(uid, snap.data());
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },

  async updateEmoji(uid: string, emoji: string): Promise<void> {
    const path = `users/${uid}`;
    const safeEmoji = clampStr(emoji, 16) || 'avatar:user';
    try {
      await updateDoc(doc(db, 'users', uid), { emoji: safeEmoji });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async signOut(): Promise<void> {
    await firebaseSignOut(auth);
  },
};
