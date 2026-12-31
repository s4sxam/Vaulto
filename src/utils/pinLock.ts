export type PinAutoLock = 'reload' | '1m' | '5m';

export interface PinLockConfig {
  saltHex: string;
  hashHex: string;
  autoLock: PinAutoLock;
  updatedAt: number;
}

const STORAGE_KEY = 'vaulto_pin_lock_v1';
const ATTEMPTS_KEY = 'vaulto_pin_lock_cooldown_v1';

export const PIN_LENGTH = 4;
export const MAX_PIN_ATTEMPTS = 5;
export const LOCKOUT_MS = 30_000;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function isValidPinFormat(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

export async function hashPin(pin: string, saltHex: string): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Secure crypto is not available in this browser.');
  }
  const encoder = new TextEncoder();
  const data = encoder.encode(`vaulto-pin:${saltHex}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

export function readPinLockConfig(): PinLockConfig | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PinLockConfig>;
    if (
      typeof parsed.saltHex === 'string' &&
      parsed.saltHex.length >= 16 &&
      typeof parsed.hashHex === 'string' &&
      parsed.hashHex.length === 64
    ) {
      const autoLock: PinAutoLock =
        parsed.autoLock === '1m' || parsed.autoLock === '5m' ? parsed.autoLock : 'reload';
      return {
        saltHex: parsed.saltHex,
        hashHex: parsed.hashHex,
        autoLock,
        updatedAt: Number(parsed.updatedAt) || 0,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function enablePinLock(
  pin: string,
  autoLock: PinAutoLock = '1m'
): Promise<PinLockConfig> {
  if (!isValidPinFormat(pin)) {
    throw new Error('PIN must be 4 digits.');
  }
  const saltBytes = new Uint8Array(16);
  crypto.getRandomValues(saltBytes);
  const saltHex = bytesToHex(saltBytes);
  const hashHex = await hashPin(pin, saltHex);
  const config: PinLockConfig = {
    saltHex,
    hashHex,
    autoLock,
    updatedAt: Date.now(),
  };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  clearPinCooldown();
  return config;
}

export function updatePinAutoLock(autoLock: PinAutoLock): PinLockConfig | null {
  const existing = readPinLockConfig();
  if (!existing) return null;
  const next: PinLockConfig = { ...existing, autoLock };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}

export function disablePinLock(): void {
  window.localStorage.removeItem(STORAGE_KEY);
  clearPinCooldown();
}

export async function verifyPinLock(pin: string): Promise<boolean> {
  const config = readPinLockConfig();
  if (!config) return true;
  if (!isValidPinFormat(pin)) return false;
  const candidate = await hashPin(pin, config.saltHex);
  return constantTimeEquals(candidate, config.hashHex);
}

export function getAutoLockDelayMs(autoLock: PinAutoLock): number | null {
  if (autoLock === '1m') return 60_000;
  if (autoLock === '5m') return 300_000;
  return null;
}

export function readPinCooldown(): { attempts: number; lockedUntil: number } {
  try {
    const raw = window.localStorage.getItem(ATTEMPTS_KEY);
    if (!raw) return { attempts: 0, lockedUntil: 0 };
    const parsed = JSON.parse(raw) as { attempts?: number; lockedUntil?: number };
    return {
      attempts: Number(parsed.attempts) || 0,
      lockedUntil: Number(parsed.lockedUntil) || 0,
    };
  } catch {
    return { attempts: 0, lockedUntil: 0 };
  }
}

export function recordFailedPinAttempt(): { attempts: number; lockedUntil: number } {
  const prev = readPinCooldown();
  const attempts = prev.attempts + 1;
  const lockedUntil = attempts >= MAX_PIN_ATTEMPTS ? Date.now() + LOCKOUT_MS : 0;
  const next = { attempts: lockedUntil > 0 ? 0 : attempts, lockedUntil };
  try {
    window.localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next;
}

export function clearPinCooldown(): void {
  try {
    window.localStorage.removeItem(ATTEMPTS_KEY);
  } catch {
    // ignore
  }
}
