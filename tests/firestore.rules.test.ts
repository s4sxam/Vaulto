/**
 * Firestore Security Rules Verification Suite (Template / Emulator Spec)
 *
 * NOTE: Requires Java (JRE 11+) and `@firebase/rules-unit-testing` to execute
 * against the local Firestore Emulator:
 *   firebase emulators:exec --only firestore "npx vitest run tests/firestore.rules.test.ts"
 *
 * This file is excluded from default unit test runs in `vitest.config.ts` so CI
 * without Java stays deterministic.
 */

export interface SecurityRuleTestCase {
  id: string;
  description: string;
  expected: 'allow' | 'deny';
  area: 'auth' | 'isolation' | 'rbac' | 'validation' | 'immutability';
}

export const FIRESTORE_RULE_TEST_MATRIX: readonly SecurityRuleTestCase[] = [
  {
    id: 'deny-unauth-read-users',
    description: 'Unauthenticated client cannot read /users/{uid}',
    expected: 'deny',
    area: 'auth',
  },
  {
    id: 'deny-cross-user-read-users',
    description: 'Signed-in user A cannot read or list /users/{userB}',
    expected: 'deny',
    area: 'isolation',
  },
  {
    id: 'deny-unverified-write-expense',
    description: 'Signed-in user with email_verified=false cannot create an expense',
    expected: 'deny',
    area: 'auth',
  },
  {
    id: 'allow-owner-create-personal-expense',
    description: 'Verified owner can create PERSONAL expense with familyId="" and serverTimestamp',
    expected: 'allow',
    area: 'validation',
  },
  {
    id: 'deny-non-member-family-expense',
    description: 'Non-member cannot read or create FAMILY expense for another familyId',
    expected: 'deny',
    area: 'isolation',
  },
  {
    id: 'deny-member-budget-escalation',
    description: 'Non-admin family member cannot update family monthlyBudget or admins array',
    expected: 'deny',
    area: 'rbac',
  },
  {
    id: 'deny-split-invalid-participant-shape',
    description: 'Rejects split record where participants[0] lacks name/share/settled or has extra keys',
    expected: 'deny',
    area: 'validation',
  },
  {
    id: 'allow-reminder-occurrence-update',
    description: 'Verified owner can update paidOccurrenceKeys, skippedOccurrenceKeys, completed, and dueDate',
    expected: 'allow',
    area: 'validation',
  },
  {
    id: 'deny-reminder-oversized-occurrence-list',
    description: 'Rejects reminder update when paidOccurrenceKeys exceeds 60 entries',
    expected: 'deny',
    area: 'validation',
  },
  {
    id: 'deny-expense-owner-change',
    description: 'Owner cannot reassign userId, spaceType, or createdAt during expense update',
    expected: 'deny',
    area: 'immutability',
  },
  {
    id: 'deny-public-profile-list',
    description: 'No client may list /publicProfiles or /usernames to prevent enumeration',
    expected: 'deny',
    area: 'isolation',
  },
  {
    id: 'deny-family-remove-last-admin',
    description: 'Admin cannot leave a non-empty family with zero remaining admins',
    expected: 'deny',
    area: 'rbac',
  },
];
