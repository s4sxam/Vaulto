import test from 'node:test';
import assert from 'node:assert/strict';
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

test('clampNumber and clampCurrency reject NaN and Infinity cleanly', () => {
  assert.equal(clampNumber(Number.NaN, 1, 100, 10), 10);
  assert.equal(clampNumber(Number.POSITIVE_INFINITY, 1, 100, 10), 10);
  assert.equal(clampNumber('not-a-number', 1, 100, 10), 10);
  assert.equal(clampCurrency(0.001, 0.01, 999999, 1), 0.01);
  assert.equal(clampCurrency(123.456, 0.01, 999999, 1), 123.46);
  assert.equal(clampCurrency(2_000_000, 0.01, 999999, 1), 999999);
});

test('clampInt enforces integer boundaries for month, year, and dueDay', () => {
  assert.equal(clampInt(13.8, 1, 12, 1), 12);
  assert.equal(clampInt(0, 1, 12, 1), 1);
  assert.equal(clampInt(Number.NaN, 2000, 2100, 2026), 2026);
  assert.equal(clampInt(1995, 2000, 2100, 2026), 2000);
  assert.equal(clampInt(5.4, 1, 31, 1), 5);
});

test('sanitizeFirestoreId cleans invalid characters and preserves valid IDs', () => {
  assert.equal(isValidFirestoreId('cat_1'), true);
  assert.equal(isValidFirestoreId('family-uuid_99'), true);
  assert.equal(isValidFirestoreId(''), false);
  assert.equal(isValidFirestoreId('bad/id space'), false);
  assert.equal(sanitizeFirestoreId('cat_1'), 'cat_1');
  assert.equal(sanitizeFirestoreId('bad/id space'), 'bad_id_space');
  assert.equal(sanitizeFirestoreId('   ', 'cat_other'), 'cat_other');
});

test('normalizeMemberProfile matches Firestore 40-char name and 16-char emoji limits', () => {
  const longName = 'A'.repeat(90);
  const normalized = normalizeMemberProfile({ name: `  ${longName}  `, emoji: '' });
  assert.equal(normalized.name.length, 40);
  assert.equal(normalized.emoji, 'avatar:family');
  assert.equal(clampStr('  hello  ', 20), 'hello');
});

test('parseDateInputMs rejects invalid calendar dates and out-of-range years', () => {
  assert.equal(parseDateInputMs('1999-12-31'), null);
  assert.equal(parseDateInputMs('2101-01-01'), null);
  assert.equal(parseDateInputMs('2026-02-30'), null);
  assert.equal(parseDateInputMs('invalid'), null);
  const valid = parseDateInputMs('2026-05-15');
  assert.ok(typeof valid === 'number' && valid > 0);
});

test('sanitizeEpochMs clamps out-of-range timestamps', () => {
  assert.equal(sanitizeEpochMs(Number.NaN, 1700000000000), 1700000000000);
  assert.equal(sanitizeEpochMs(9999999999999), 4102444800000);
});

test('sanitizeSplitParticipants caps at 20 and removes NaN shares', () => {
  const raw = Array.from({ length: 25 }, (_, i) => ({
    name: i === 0 ? '   ' : `Person ${i}`,
    share: i === 0 ? Number.NaN : 12.345,
    settled: i % 2 === 0,
  }));
  const clean = sanitizeSplitParticipants(raw);
  assert.equal(clean.length, 20);
  assert.equal(clean[0].name, 'Friend');
  assert.equal(clean[0].share, 0);
  assert.equal(clean[1].share, 12.35);
});

test('formatFirestoreActionError maps wrapped JSON Firestore errors cleanly', () => {
  const wrapped = new Error(
    JSON.stringify({
      error: 'Missing or insufficient permissions.',
      operationType: 'write',
      path: 'expenses/123',
    })
  );
  assert.equal(
    formatFirestoreActionError(wrapped),
    'Permission denied while syncing with Firebase.'
  );
  const quotaErr = new Error(
    JSON.stringify({
      error: "Quota exceeded for quota metric 'Free daily read units per project'.",
    })
  );
  assert.match(formatFirestoreActionError(quotaErr), /quota exceeded/i);
});
