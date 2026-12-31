# Production Release Checklist

## Completed & Verified in Repository
- [x] Centralized integer minor-unit money engine (`src/domain/money.ts`) verified with unit tests.
- [x] Exact split reconciliation in `SplitHistoryCard.tsx` and atomic `writeBatch` split logging in `AddExpenseScreen.tsx`.
- [x] Timezone-aware, DST-safe date engine (`src/domain/dates.ts`) replacing UTC `toISOString().slice(0, 10)` in exports and print view.
- [x] Centralized recurring reminder engine (`src/domain/recurrence.ts`) fixing `WEEKLY` and `ONCE` isolation with legacy `lastPaidMonth` compatibility.
- [x] Pure extracted calculators (`src/domain/calculators.ts`) with FY 2025-26 marginal relief and unpayable-debt warnings.
- [x] Hardened `/firestore.rules` (split participant schema + bounded reminder occurrence fields) and updated `/firebase-blueprint.json`.
- [x] Defined composite indexes in `/firestore.indexes.json`.
- [x] Added CSP meta tag in `/index.html` and hardened CSV formula-injection escaping.
- [x] Scoped `localStorage` keys per UID and cleared transient state synchronously on sign-out.
- [x] Converted family membership mutations to `runTransaction` and moved `syncFamilyLink` out of `onSnapshot`.
- [x] Memoized `VaultoContext` value and narrowed public-profile effect dependencies.
- [x] Lazy-loaded all 10 screens via `React.lazy` + `Suspense` with hash-based routing (`#/...`) and `manualChunks` splitting.
- [x] Added Vitest unit tests (33/33 passing, 89.95% domain stmt coverage), npm scripts (`typecheck`, `test`, `test:coverage`, `check`), and `.github/workflows/ci.yml`.
- [x] Verified `npm run lint` (0 errors), `npm run typecheck` (0 errors), `npm run test:coverage` (pass), and `npm run build` (pass, 489.49 kB entry JS).

## Required Before Deploying Live (Owner Action Required)
- [ ] **Review & Approve Live Firestore Rules Deployment:** Deploy `/firestore.rules` to Firebase project `lexical-yardage-p61wv` (`firebase deploy --only firestore:rules`). **Required before users toggle `WEEKLY`/`ONCE` reminders in production**, because legacy live rules reject the new optional occurrence fields.
- [ ] **Deploy Composite Indexes:** Deploy `/firestore.indexes.json` (`firebase deploy --only firestore:indexes`) and wait for `READY` status before switching `budgetRepository` month queries to server-side `where()`.
- [ ] **Generate Lockfile & Run Dependency Audit:** Commit `package-lock.json` via `npm install --package-lock-only` and run `npm audit --audit-level=high`.
- [ ] **Run Firestore Emulator Rules Suite:** In an environment with Java 11+, install `@firebase/rules-unit-testing` and execute `tests/firestore.rules.test.ts` against the emulator.
- [ ] **Manual / E2E QA & Lighthouse Pass:** Verify Google Sign-In popup, CSP compatibility in browser console (no blocked Firebase/font requests), family creation/join/leave transactions, offline/reconnect banner, hash deep links/back button, dark mode, privacy blur, and Lighthouse/Web Vitals.
- [ ] **Decide on Server-Side Split Validation (Optional):** If untrusted direct Firestore API writes are in scope, move split bill validation behind a Cloud Function (Firestore Rules cannot iterate lists).
