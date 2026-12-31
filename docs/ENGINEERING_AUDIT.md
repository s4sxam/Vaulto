# Vaulto — Engineering Audit Report (Phase 0)

**Audit date:** 2026-12-31  
**Scope:** Full repository (`src/`, `firestore.rules`, `firebase-blueprint.json`, `vite.config.ts`, `index.html`, `package.json`, `eslint.config.js`).  
**Constraints verified:** Preserve UI/branding/features; stay on React 19 + TypeScript + Vite 6 + Tailwind v4 + Firebase; do not deploy live rules without owner approval.

---

## Baseline Measurements

| Check | Baseline Result |
|---|---|
| `npm run build` (`tsc -b && vite build`) | PASS (12.07s) |
| Initial JS bundle (`dist/assets/index-vntzu7Yu.js`) | **2,426.25 kB** raw / **598.13 kB** gzip (single chunk, >500 kB warning) |
| CSS bundle (`dist/assets/index-CoIDmD9Z.css`) | **93.14 kB** raw / **14.68 kB** gzip |
| `npm run lint` (`eslint .`) | PASS (0 errors, 4 `react-refresh/only-export-components` warnings) |
| `node --test src/utils/firestoreSanitizers.test.ts` | **FAIL** (`ERR_MODULE_NOT_FOUND` on extensionless TS import; no Vitest runner configured) |
| `npm audit` | Blocked (`ENOLOCK` — no `package-lock.json` present after removing `bun.lock`) |
| Java runtime for Firebase Emulator | Unavailable in container (`which java` empty) |

---

## Confirmed Issues

### P0 — Critical

1. **Floating-point arithmetic & silent money loss/creation**
   - **Files:** `src/utils/firestoreSanitizers.ts:48-57,130-142`, `src/components/SplitHistoryCard.tsx:90-152`, `src/screens/AddExpenseScreen.tsx:141-172`, `src/context/VaultoContext.tsx:711,728,733,737,744`, `src/components/tools/TaxDebtShopTools.tsx:240-340`
   - **Root cause:** Monetary math uses IEEE-754 floating point directly (`Math.round(clamped * 100) / 100`, `currentTotal / count`, `.reduce((s, e) => s + e.amount, 0)`). Splitting ₹100 among 3 yields `33.33 × 3 = 99.99` (loses ₹0.01). `AddExpenseScreen` allows ₹0.50 split mismatch (`Math.abs(lineSum - amt) > 0.5`). `SplitHistoryCard` allows ₹1.00 custom mismatch (`Math.abs(customSum - currentTotal) <= 1`).
   - **Solution:** Add centralized integer minor-unit (`paise`) money engine `src/domain/money.ts` with deterministic remainder distribution, exact Decimal string parsing, currency validation, and unit tests.

2. **Silent clamping of invalid amounts in repositories**
   - **Files:** `src/data/budgetRepository.ts:205,635,657,790,845`, `src/data/financeRepository.ts:212,247,304,366`, `src/data/plannerRepository.ts:148,203,276,278,310,332,358-360`
   - **Root cause:** `clampCurrency(amount, min, max, fallback)` silently converts `NaN`, `Infinity`, `0`, or negative values to `0.01` or `1` instead of rejecting invalid financial records.
   - **Solution:** Add `assertValidAmount()` throwing explicit typed validation errors in repository write paths while preserving legacy read clamping for existing data.

3. **Non-atomic multi-line split expense creation**
   - **Files:** `src/screens/AddExpenseScreen.tsx:161-165`
   - **Root cause:** Split expense lines are written sequentially via `await addExpense(...)` in a loop. A failure mid-loop leaves partial records persisted.
   - **Solution:** Add `budgetRepository.addExpensesBatch()` using Firestore `writeBatch` so split expense lines commit atomically.

4. **Recurring reminder engine ignores frequency (`WEEKLY`, `ONCE`)**
   - **Files:** `src/utils/reminderStatus.ts:13-78`, `src/context/VaultoContext.tsx:1188-1231`, `src/data/plannerRepository.ts:169-186`
   - **Root cause:** `getReminderStatus` and `toggleReminderPaid` unconditionally use `M-YYYY` month keys and `dueDay` as day-of-month. Paying a `WEEKLY` reminder marks it paid for the entire month; paying a `ONCE` reminder resets it unpaid next month; no per-occurrence tracking or skipped status exists.
   - **Solution:** Build centralized recurrence engine `src/domain/recurrence.ts` supporting `ONCE`, `WEEKLY`, and `MONTHLY`, stable occurrence IDs (`once`, `W-YYYY-MM-DD`, `M-YYYY`), overdue/today/soon/upcoming/paid/skipped states, month-end clamping, leap-year safety, and backward compatibility with legacy `lastPaidMonth`.

5. **Split participant validation gap in Firestore security rules**
   - **Files:** `firestore.rules:303-313`
   - **Root cause:** `isValidSplit(data)` checks `data.participants[0] is map` only. It does not validate `name`, `share`, or `settled` fields, nor check `paidBy` / participant constraints or bounds on share amounts.
   - **Solution:** Tighten `isValidSplit` in `firestore.rules` (noting Firestore Rules' lack of list iteration) to strictly validate `participants[0]` schema/keys/types/bounds, document rule-engine limits transparently, and enforce complete participant validation, deduplication, and minor-unit total reconciliation in `financeRepository.addSplit` / `src/domain/money.ts`. **Do not deploy to live Firestore without explicit owner approval.**

6. **Race conditions in concurrent family membership mutations**
   - **Files:** `src/data/budgetRepository.ts:360-578`
   - **Root cause:** `approveJoinRequest`, `addMemberDirectly`, `removeMember`, and `leaveFamily` read with `getDoc`, compute updated arrays in JS, then write via `writeBatch`/`updateDoc` outside `runTransaction`. Concurrent operations can overwrite member/admin lists or drop the last admin.
   - **Solution:** Migrate those mutations to `runTransaction` for atomic read-modify-write integrity.

7. **Production log PII exposure**
   - **Files:** `src/firebase/errors.ts:34-52`
   - **Root cause:** `handleFirestoreError` logs `authInfo.email` and `providerInfo[].email` verbatim to `console.error` in all environments.
   - **Solution:** Add a privacy-safe redactor for production console logs while keeping structured error metadata for diagnostics.

### P1 — High

8. **UTC date shifting bugs via `toISOString().slice(0, 10)`**
   - **Files:** `src/utils/export.ts:28,111,135`, `src/screens/ToolsScreen.tsx:150,152,1264`
   - **Root cause:** `toISOString()` converts local instants to UTC. In `Asia/Kolkata` (+05:30), expenses recorded between 00:00 and 05:29 local time shift to the previous day in CSV exports and range pickers.
   - **Solution:** Add centralized date/timezone module `src/domain/dates.ts` distinguishing absolute timestamps from local financial calendar dates (`YYYY-MM-DD`, month/year, leap year, `Asia/Kolkata` / user timezone support).

9. **Global `localStorage` keys leaking state between accounts**
   - **Files:** `src/context/VaultoContext.tsx:260-306,763-767`, `src/components/IncomeSection.tsx:28-76`
   - **Root cause:** `vaulto_privacy`, `vaulto_rollover`, and `vaulto_income_templates` are stored under un-namespaced global keys. On a shared device, Account B inherits Account A's saved income templates and preferences.
   - **Solution:** Scope per-account preferences and templates by `uid` (with legacy migration/cleanup option) and purge in-memory/transient state cleanly on sign-out.

10. **No route-level code splitting (2.43 MB initial JS bundle)**
    - **Files:** `src/App.tsx:8-17`
    - **Root cause:** All 10 screens (including Recharts-heavy `AnalyticsScreen` and `ToolsScreen`) are statically imported into the entry bundle.
    - **Solution:** Convert screens and heavy tool groups to `React.lazy` + `Suspense`, configure Vite manual chunks (`firebase`, `recharts`, `lucide-react`), and sync URL hash routes for deep linking & browser history.

11. **Missing `useMemo` on `VaultoContext` value & write inside `onSnapshot`**
    - **Files:** `src/context/VaultoContext.tsx:434-458,489-507,1476-1562`
    - **Root cause:** `value` object is recreated on every render (even toast ticks), triggering app-wide re-renders. `subscribeUserFamilies` triggers `syncFamilyLink` directly inside the snapshot callback. Public-profile fetching depends on the full `family` object reference instead of `memberListKey`.
    - **Solution:** Memoize context value, move `syncFamilyLink` into a guarded `useEffect`, stabilize `memberPublicProfiles` effect dependencies, and add duplicate-submission guards on `toggleReminderPaid` and `purchasePlan`.

12. **Debt payoff silently caps unpayable debt at 600 months**
    - **Files:** `src/components/tools/TaxDebtShopTools.tsx:240-340`
    - **Root cause:** If minimum payment is less than monthly interest, the loop hits 600 iterations and displays "Debt-free in 600 months" instead of flagging negative amortization.
    - **Solution:** Extract pure, tested debt/tax/SIP/FD calculations to `src/domain/calculators.ts` with explicit `unpayable` detection and minor-unit rounding.

13. **Client-side filtering after unbounded `limit(1000)` expense fetches**
    - **Files:** `src/data/budgetRepository.ts:883-1029`
    - **Root cause:** Personal and family expense queries fetch up to 1,000 lifetime docs and filter `month` and `year` client-side. Users exceeding 1,000 expenses silently miss records and pay high read amplification.
    - **Solution:** Document composite index requirements in `firestore.indexes.json` and use server-side `where('year', '==', safeYear)` / `where('month', '==', safeMonth)` where supported without breaking existing queries.

### P2 — Medium

14. **Silent truncation of planned purchase expense > ₹9,99,999** (`src/context/VaultoContext.tsx:1343`)
15. **Missing Content Security Policy meta / HTTP security headers doc** (`index.html`)
16. **Missing `generateId` CSPRNG fallback** (`src/utils/formatters.ts:36-41`) — uses `Math.random()` fallback instead of `crypto.getRandomValues`.
17. **Missing CI/CD workflows & automated test scripts** (`.github/workflows/ci.yml`, `package.json`).

---

## Implementation Order

1. **Phase 1 — Financial accuracy engine (`src/domain/money.ts`, `src/domain/calculators.ts`) + Phase 5 — Date/timezone engine (`src/domain/dates.ts`)**
2. **Phase 2 — Recurring reminder engine (`src/domain/recurrence.ts`, `src/utils/reminderStatus.ts`, `plannerRepository.ts`)**
3. **Phase 3 — Security hardening (`firestore.rules`, `firebase-blueprint.json`, `errors.ts`, `firestoreSanitizers.ts`, `financeRepository.ts`, `budgetRepository.ts`, `index.html`, `firestore.rules.test.ts`)**
4. **Phase 4 — State & repository hardening (`VaultoContext.tsx`, `IncomeSection.tsx`, `SplitHistoryCard.tsx`, `AddExpenseScreen.tsx`, `TaxDebtShopTools.tsx`, `WealthTools.tsx`, `export.ts`)**
5. **Phase 6 & 7 — Lazy routing, URL history sync, manual chunks, offline/account isolation (`App.tsx`, `vite.config.ts`, `OfflineIndicator.tsx`, `usePendingWrites`)**
6. **Phase 8 & 12 — Vitest suite, CI workflow, `package.json` scripts, and full `docs/` deliverables**
