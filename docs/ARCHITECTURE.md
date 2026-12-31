# Vaulto Architecture

## Overview
Vaulto is a client-rendered React 19 + TypeScript + Vite 6 + Tailwind CSS v4 Progressive Web App backed by Firebase Authentication and Cloud Firestore (Enterprise database `ai-studio-vaulto-1e763022-4f9f-4eeb-bd9a-559c5b716973`).

## Layered Structure
```
src/
├── domain/                 # Pure, deterministic business logic (zero React/Firebase deps)
│   ├── money.ts            # Integer minor-unit (paise) arithmetic, currency specs, split reconciliation
│   ├── dates.ts            # Timezone-aware calendar date utilities (IST-safe, DST-safe)
│   ├── recurrence.ts       # Occurrence-based reminder engine (MONTHLY / WEEKLY / ONCE)
│   └── calculators.ts      # SIP, Lump Sum, FD/RD, India FY25-26 Tax, Debt Snowball/Avalanche, Loan Prepay
├── data/                   # Firestore repositories (input validation, transactions, error wrapping)
│   ├── authRepository.ts
│   ├── budgetRepository.ts # Includes writeBatch for split expenses & transactions for membership ops
│   ├── financeRepository.ts
│   └── plannerRepository.ts
├── firebase/               # Firebase SDK initialization and redacted error handler
│   ├── config.ts
│   └── errors.ts
├── context/
│   └── VaultoContext.tsx   # Auth gate, real-time subscriptions, memoized context value, account-scoped prefs
├── screens/                # 10 lazy-loaded screens routed via hash-synced state in App.tsx
├── components/             # Reusable UI, charts, forms, and calculators
├── hooks/                  # Theme, online status, PWA install, scroll reveal
├── utils/                  # Sanitization, formatting, CSV/JSON export, ID generation
└── types/
    └── models.ts           # Shared TypeScript domain interfaces
```

## Key Architectural Decisions
- **Pure Domain Layer:** Monetary math, calendar dates, recurring reminders, and financial calculators live in `src/domain/*` with 89.95% statement coverage and 96.87% function coverage.
- **Authoritative Server State:** Cloud Firestore listeners synchronize profiles, family groups, budgets, expenses, reminders, plans, incomes, category caps, and split records. Side effects (such as `authRepository.syncFamilyLink`) run in dedicated guarded `useEffect` hooks outside `onSnapshot` callbacks.
- **Memoized Context & Narrow Effect Dependencies:** `VaultoContext` memoizes its exposed `value` object with `useMemo` and tracks primitive profile/member keys in effect dependencies to prevent unnecessary refetches and tree-wide re-renders.
- **Atomic Multi-Document Writes:** Split expense logging uses Firestore `writeBatch` (`addExpensesBatch`, max 50 lines). Family membership mutations (`approveJoinRequest`, `addMemberDirectly`, `removeMember`, `leaveFamily`) run inside `runTransaction`.
- **Route Code-Splitting & Hash Sync:** All 10 screens load lazily via `React.lazy` + `Suspense`, and `App.tsx` synchronizes routes to `#/...` hashes so browser Back/Forward and authorized deep links work cleanly without bypassing auth or onboarding guards.
- **Account Isolation:** Local UI preferences (`vaulto_privacy_<uid>`, `vaulto_rollover_<uid>`, `vaulto_income_templates_<uid>`) are strictly keyed by Firebase UID and cleared synchronously on `signOut()`.

## Known Architectural Trade-Offs
- **No Server Backend:** All logic runs client-side with Firestore Security Rules as the enforcement boundary. Per-item list invariants (such as exact split share reconciliation) are enforced by client domain validators because Firestore Rules cannot iterate arbitrary lists.
- **Client-Side Month Filtering on Expenses:** `budgetRepository` currently reads bounded collections (`limit(1000)`) and filters `month`/`year` client-side until the composite indexes in `firestore.indexes.json` are deployed to production.
- **No `useSyncExternalStore` / Slice Context Split Yet:** `VaultoContext` remains a single memoized provider; splitting high-frequency UI state (toast/privacy) from data subscriptions is a recommended future improvement if render profiling ever shows contention.
