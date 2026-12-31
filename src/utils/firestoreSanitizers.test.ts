import { describe, expect, it } from 'vitest';
import {
  clampCurrency,
  clampInt,
  clampNumber,
  clampStr,
  formatFirestoreActionError,
  isValidFirestoreId,
  normalizeMemberProfile,
  parseDateInputMs,
  sanitizeEpochMs,
  sanitizeFirestoreId,
  sanitizeSplitParticipants,
} from './firestoreSanitizers';

describe('firestoreSanitizers', () => {
  it('clampNumber and clampCurrency reject NaN and Infinity cleanly', () => {
    expect(clampNumber(Number.NaN, 1, 100, 10)).toBe(10);
    expect(clampNumber(Number.POSITIVE_INFINITY, 1, 100, 10)).toBe(10);
    expect(clampNumber('not-a-number', 1, 100, 10)).toBe(10);
    expect(clampCurrency(0.001, 0.01, 999999, 1)).toBe(0.01);
    expect(clampCurrency(123.456, 0.01, 999999, 1)).toBe(123.46);
    expect(clampCurrency(2_000_000, 0.01, 999999, 1)).toBe(999999);
  });

  it('clampInt enforces integer boundaries for month, year, and dueDay', () => {
    expect(clampInt(13.8, 1, 12, 1)).toBe(12);
    expect(clampInt(0, 1, 12, 1)).toBe(1);
    expect(clampInt(Number.NaN, 2000, 2100, 2026)).toBe(2026);
    expect(clampInt(1995, 2000, 2100, 2026)).toBe(2000);
    expect(clampInt(5.4, 1, 31, 1)).toBe(5);
  });

  it('sanitizeFirestoreId cleans invalid characters and preserves valid IDs', () => {
    expect(isValidFirestoreId('cat_1')).toBe(true);
    expect(isValidFirestoreId('family-uuid_99')).toBe(true);
    expect(isValidFirestoreId('')).toBe(false);
    expect(isValidFirestoreId('bad/id space')).toBe(false);
    expect(sanitizeFirestoreId('cat_1')).toBe('cat_1');
    expect(sanitizeFirestoreId('bad/id space')).toBe('bad_id_space');
    expect(sanitizeFirestoreId('   ', 'cat_other')).toBe('cat_other');
  });

  it('normalizeMemberProfile matches Firestore 40-char name and 16-char emoji limits', () => {
    const longName = 'A'.repeat(90);
    const normalized = normalizeMemberProfile({ name: `  ${longName}  `, emoji: '' });
    expect(normalized.name.length).toBe(40);
    expect(normalized.emoji).toBe('avatar:family');
    expect(clampStr('  hello  ', 20)).toBe('hello');
  });

  it('parseDateInputMs rejects invalid calendar dates and out-of-range years', () => {
    expect(parseDateInputMs('1999-12-31')).toBeNull();
    expect(parseDateInputMs('2101-01-01')).toBeNull();
    expect(parseDateInputMs('2026-02-30')).toBeNull();
    expect(parseDateInputMs('invalid')).toBeNull();
    const valid = parseDateInputMs('2026-05-15');
    expect(typeof valid === 'number' && valid > 0).toBe(true);
  });

  it('sanitizeEpochMs clamps out-of-range timestamps', () => {
    expect(sanitizeEpochMs(Number.NaN, 1700000000000)).toBe(1700000000000);
    expect(sanitizeEpochMs(9999999999999)).toBe(4102444800000);
  });

  it('sanitizeSplitParticipants caps at 20 and removes NaN shares', () => {
    const raw = Array.from({ length: 25 }, (_, i) => ({
      name: i === 0 ? '   ' : `Person ${i}`,
      share: i === 0 ? Number.NaN : 12.345,
      settled: i % 2 === 0,
    }));
    const clean = sanitizeSplitParticipants(raw);
    expect(clean.length).toBe(20);
    expect(clean[0].name).toBe('Friend');
    expect(clean[0].share).toBe(0);
    expect(clean[1].share).toBe(12.35);
  });

  it('formatFirestoreActionError maps wrapped JSON Firestore errors cleanly', () => {
    const wrapped = new Error(
      JSON.stringify({
        error: 'Missing or insufficient permissions.',
        operationType: 'write',
        path: 'expenses/123',
      })
    );
    expect(formatFirestoreActionError(wrapped)).toBe(
      'Permission denied while syncing with Firebase.'
    );
    const quotaErr = new Error(
      JSON.stringify({
        error: "Quota exceeded for quota metric 'Free daily read units per project'.",
      })
    );
    expect(formatFirestoreActionError(quotaErr)).toMatch(/quota exceeded/i);
  });
});
