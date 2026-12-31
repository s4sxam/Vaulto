import { FamilyMemberProfile, SplitParticipant } from '../types/models';

export const MAX_TIMESTAMP_MS = 4102444800000; // 2100-01-01T00:00:00.000Z
export const MIN_TIMESTAMP_MS = 946684800000; // 2000-01-01T00:00:00.000Z
export const MIN_YEAR = 2000;
export const MAX_YEAR = 2100;
export const MAX_PHOTO_URL_LENGTH = 20000;

const DOC_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
export const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/;

export function clampStr(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

export function normalizeUsernameInput(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/^@+/, '').toLowerCase();
}

export function isValidUsername(value: unknown): value is string {
  return typeof value === 'string' && USERNAME_REGEX.test(value);
}

export function sanitizePhotoUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_PHOTO_URL_LENGTH) return '';
  if (trimmed.startsWith('https://')) return trimmed;
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed;
  }
  return '';
}

export function clampNumber(
  value: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(Math.max(n, min), max);
}

export function clampCurrency(
  value: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  const clamped = clampNumber(value, min, max, fallback);
  const rounded = Math.round(clamped * 100) / 100;
  return Math.min(Math.max(rounded, min), max);
}

export function clampInt(
  value: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(Math.max(Math.round(n), min), max);
}

export function isValidFirestoreId(value: unknown): value is string {
  return typeof value === 'string' && DOC_ID_REGEX.test(value.trim());
}

export function sanitizeFirestoreId(value: unknown, fallback = 'other'): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (DOC_ID_REGEX.test(trimmed)) return trimmed;
    const cleaned = trimmed.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 128);
    if (DOC_ID_REGEX.test(cleaned)) return cleaned;
  }
  return fallback;
}

export function normalizeMemberProfile(
  profile: Partial<FamilyMemberProfile> | undefined | null
): FamilyMemberProfile {
  const cleanUsername = normalizeUsernameInput(profile?.username ?? '');
  return {
    name: clampStr(profile?.name ?? '', 40) || 'Member',
    ...(isValidUsername(cleanUsername) ? { username: cleanUsername } : {}),
    emoji: clampStr(profile?.emoji ?? '', 16) || 'avatar:family',
  };
}

export function sanitizeEpochMs(value: unknown, fallback = Date.now()): number {
  const safeFallback =
    Number.isFinite(fallback) && fallback >= MIN_TIMESTAMP_MS && fallback <= MAX_TIMESTAMP_MS
      ? Math.round(fallback)
      : Date.now();
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0) return safeFallback;
  return Math.min(Math.max(Math.round(n), 1), MAX_TIMESTAMP_MS);
}

export function parseDateInputMs(
  value: string,
  hours = 12,
  minutes = 0,
  seconds = 0
): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (y < MIN_YEAR || y > MAX_YEAR || m < 1 || m > 12 || d < 1 || d > 31) {
    return null;
  }
  const dt = new Date(y, m - 1, d, hours, minutes, seconds);
  if (
    dt.getFullYear() !== y ||
    dt.getMonth() !== m - 1 ||
    dt.getDate() !== d
  ) {
    return null;
  }
  return dt.getTime();
}

export function sanitizeSplitParticipants(
  participants: SplitParticipant[]
): SplitParticipant[] {
  return participants.slice(0, 20).map((p) => {
    const rawShare = typeof p.share === 'number' ? p.share : Number(p.share);
    const safeShare = Number.isFinite(rawShare) ? Math.max(rawShare, 0) : 0;
    return {
      name: clampStr(p.name, 30) || 'Friend',
      share: Math.round(Math.min(safeShare, 10_000_000) * 100) / 100,
      settled: Boolean(p.settled),
    };
  });
}

export function formatFirestoreActionError(
  error: unknown,
  fallback = 'Sync failed. Please try again.'
): string {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  let inner = raw;
  try {
    const parsed = JSON.parse(raw) as { error?: unknown };
    if (parsed && typeof parsed.error === 'string') {
      inner = parsed.error;
    }
  } catch {
    // plain error message
  }
  const lower = inner.toLowerCase();
  if (lower.includes('quota exceeded')) {
    return 'Firestore daily quota exceeded. Please try again after midnight Pacific.';
  }
  if (lower.includes('requires an index')) {
    return 'A Firestore index is required for this query.';
  }
  if (lower.includes('permission-denied') || lower.includes('insufficient permissions')) {
    return 'Permission denied while syncing with Firebase.';
  }
  if (lower.includes('client is offline') || lower.includes('network')) {
    return 'You appear to be offline. Changes could not be saved.';
  }
  return fallback;
}
