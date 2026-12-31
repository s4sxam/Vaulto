# Vaulto Security Audit

## Scope
Audited `firestore.rules`, `firebase-blueprint.json`, `src/firebase/errors.ts`, `src/utils/export.ts`, `src/utils/formatters.ts`, `index.html`, and client-side account isolation (`VaultoContext.tsx`, `IncomeSection.tsx`).

## Remediations Implemented (Verified in Source)
| Area | Finding | Fix Applied |
|---|---|---|
| Split Schema Rules | `firestore.rules` previously checked only `data.participants[0] is map` | Added `isValidSplitParticipant(p)` enforcing `hasAll`/`hasOnly(['name', 'share', 'settled'])`, bounded name (`1..30`), non-negative bounded share (`0..10,000,000`), and boolean `settled`. Documented Firestore's no-list-iteration limit. |
| Reminder Rules | New occurrence fields needed bounded rule validation | Added `isValidOccurrenceKeyList()` (list `<= 60`, first element string `1..20`), extended `isValidReminder()` and `allow update` `affectedKeys().hasOnly(...)` with optional `dueDate`, `paidOccurrenceKeys`, `skippedOccurrenceKeys`, `completed`. |
| Content Security Policy | `index.html` lacked a CSP meta tag | Added `<meta http-equiv="Content-Security-Policy">` restricting `default-src 'self'`, scripts to `'self'`, `apis.google.com`, `www.gstatic.com`, connections to Google/Firebase APIs, `object-src 'none'`, and `base-uri 'self'`. |
| CSV Formula Injection | Leading-space formula triggers could bypass naive prefix checks | Hardened `escapeCsv()` in `src/utils/export.ts` to trim leading spaces/tabs/NBSP before checking `=`, `+`, `-`, `@` triggers; verified with unit tests. |
| Cryptographic ID Fallback | `generateId()` previously fell back to `Math.random()` | Replaced fallback with `crypto.getRandomValues` in `src/utils/formatters.ts`. |
| Error Log Redaction | Production console logs could expose user emails or long IDs | Updated `src/firebase/errors.ts` to redact emails and long identifiers in logs while preserving the structured `FirestoreErrorInfo` error payload. |
| Account Storage Isolation | `vaulto_privacy`, `vaulto_rollover`, and `vaulto_income_templates` were global keys | Scoped all three keys per `uid` and cleared transient context state (`pendingCategoryFilter`, `rolloverAmount`, `toast`, `activeSpace`, `familySkipped`, `privacyMode`, `rolloverEnabled`) synchronously on `signOut()`. |

## Controls Preserved
- Default-deny global catch-all rule (`allow read, write: if false`).
- `isVerified()` required for all mutating operations.
- Owner-only isolation on `/users/{uid}` and all subcollections; `allow list: if false` on `/users`, `/publicProfiles`, and `/usernames` to prevent enumeration.
- Family RBAC checks: only admins can update `monthlyBudget`, `name`, `admins`, approve join requests, or add/remove members; families cannot be left with zero admins while non-empty.
- Immutable field enforcement (`id`, `createdAt`, `userId`, `ownerId`, `spaceType`, `familyId`) on updates.
- Server-timestamp equality checks (`request.time`) on creation.

## Verification Gaps & Unverified Items
- **Firestore Rules NOT Deployed Live:** Updated `firestore.rules` and `firestore.indexes.json` have NOT been deployed to project `lexical-yardage-p61wv` pending explicit owner approval.
- **Emulator Execution Unverified:** Java runtime (`java`) is not installed in this container, so the Firestore Emulator Suite cannot execute `tests/firestore.rules.test.ts` here. A 12-case verification matrix is documented in `tests/firestore.rules.test.ts` for execution via `firebase emulators:exec --only firestore`.
- **Dependency Audit (`npm audit`) Unverified:** Blocked by `ENOLOCK` because `package-lock.json` is not committed in this environment after removing `bun.lock`. CI workflow (`.github/workflows/ci.yml`) runs `npm audit --audit-level=high` automatically once a lockfile is present.
- **Server-Side List Enforcement:** Firestore Security Rules cannot iterate arrays; full per-participant split reconciliation and uniqueness rely on client-side `validateAndReconcileSplit()`. If untrusted direct API writes become a threat model, move split creation behind a Cloud Function / Admin SDK endpoint.
