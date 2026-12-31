import { PaymentMethod } from '../types/models';

export interface MerchantRule {
  pattern: string; // lowercase normalized merchant keyword
  categoryName: string;
  paymentMethod?: PaymentMethod;
  updatedAt: number;
}

const STORAGE_KEY = 'vaulto_merchant_rules_v1';
const MAX_RULES = 200;

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'via',
  'paid',
  'payment',
  'upi',
  'imps',
  'neft',
  'rtgs',
  'pos',
  'atm',
  'card',
  'cash',
  'bank',
  'ref',
  'txn',
  'debited',
  'credited',
  'purchase',
  'order',
  'bill',
  'split',
  'expense',
  'pvt',
  'ltd',
  'llp',
  'india',
  'online',
  'inr',
  'rs',
]);

/**
 * Extracts a stable, short merchant key from a raw note or SMS description.
 * Returns null if the note has no meaningful merchant word.
 */
export function extractMerchantKey(note: string): string | null {
  const cleaned = note
    .toLowerCase()
    .replace(/\[split[^\]]*\]/gi, ' ')
    .replace(/[a-z0-9._-]+@[a-z]+/gi, (match) => match.split('@')[0])
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return null;

  const words = cleaned
    .split(' ')
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));

  if (words.length === 0) return null;
  return words.slice(0, 2).join(' ').slice(0, 32);
}

export function matchMerchantRule(
  text: string,
  rules: readonly MerchantRule[]
): MerchantRule | null {
  const hay = text.toLowerCase().trim();
  if (!hay || rules.length === 0) return null;

  // Prefer longest matching pattern so "swiggy instamart" beats "swiggy"
  const sorted = [...rules].sort((a, b) => b.pattern.length - a.pattern.length);
  for (const rule of sorted) {
    if (rule.pattern && hay.includes(rule.pattern)) {
      return rule;
    }
  }
  return null;
}

export function upsertMerchantRule(
  existing: readonly MerchantRule[],
  note: string,
  categoryName: string,
  paymentMethod?: PaymentMethod,
  nowMs: number = Date.now()
): MerchantRule[] {
  const pattern = extractMerchantKey(note);
  if (!pattern || !categoryName.trim()) return [...existing];

  const next = existing.filter((r) => r.pattern !== pattern);
  next.unshift({
    pattern,
    categoryName: categoryName.trim(),
    paymentMethod,
    updatedAt: nowMs,
  });
  return next.slice(0, MAX_RULES);
}

export function readMerchantRules(): MerchantRule[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is MerchantRule =>
        item &&
        typeof item === 'object' &&
        typeof item.pattern === 'string' &&
        typeof item.categoryName === 'string'
    );
  } catch {
    return [];
  }
}

export function saveMerchantRules(rules: readonly MerchantRule[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rules.slice(0, MAX_RULES)));
  } catch {
    // Ignore storage quota errors
  }
}

export function learnMerchantRule(
  note: string,
  categoryName: string,
  paymentMethod?: PaymentMethod
): MerchantRule[] {
  const updated = upsertMerchantRule(readMerchantRules(), note, categoryName, paymentMethod);
  saveMerchantRules(updated);
  return updated;
}
