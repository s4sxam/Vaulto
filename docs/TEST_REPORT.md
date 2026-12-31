# Automated Test Report

## Test Runner & Configuration
- **Framework:** Vitest `5.1.2` with `@vitest/coverage-v8` (`vitest.config.ts`).
- **Environment:** Node.js `v22.24.0` (unit tests cover `src/**/*.test.ts`; `tests/firestore.rules.test.ts` is excluded until Java/Emulator is available).
- **Commands:** `npm run test`, `npm run test:coverage`, `npm run typecheck`, `npm run lint`, `npm run build`, `npm run check`.

## Executed Verification Results
| Check | Command | Result |
|---|---|---|
| TypeScript type-check | `npm run typecheck` (`tsc --noEmit`) | PASS (0 errors) |
| ESLint | `npm run lint` (`eslint .`) | PASS (0 errors, 4 pre-existing `react-refresh/only-export-components` warnings in `AvatarBadge.tsx` and `CategoryIcon.tsx`) |
| Production build | `npm run build` (`tsc -b && vite build`) | PASS (10.83s, 2,284 modules transformed) |
| Unit tests + coverage | `npm run test:coverage` | **PASS — 6/6 files, 33/33 tests (1.98s)** |

## Unit Test Suite Breakdown
| Test File | Tests | Focus |
|---|---:|---|
| `src/domain/money.test.ts` | 8 | `0.10 + 0.20 === 0.30`, `1.005` HALF_UP rounding, currency mismatch rejection, `₹100 / 3` exact split, Hamilton percent split, subtraction drift, bounds/NaN/Infinity rejection, duplicate split participant rejection |
| `src/domain/recurrence.test.ts` | 6 | Weekly ISO week isolation, permanent `ONCE` completion, monthly day-31 clamping & leap-year Feb 29, legacy `lastPaidMonth` compatibility, skipped occurrence exclusion, monthly equivalent commitments |
| `src/domain/dates.test.ts` | 4 | Leap year century rules, IST vs UTC midnight boundary, strict calendar date validation, DST-safe `diffCalendarDays` and ISO week starts |
| `src/domain/calculators.test.ts` | 5 | SIP/Lump Sum zero-rate guard, FD/RD maturity, FY 2025-26 Section 87A rebate + marginal relief above ₹12L, unpayable multi-debt detection, loan prepayment savings |
| `src/utils/firestoreSanitizers.test.ts` | 8 | NaN/Infinity clamping, integer bounds, Firestore ID validation, member profile normalization, invalid dates, epoch clamping, split participant sanitization, wrapped JSON error mapping |
| `src/utils/export.test.ts` | 2 | CSV formula injection neutralization (incl. leading-whitespace triggers), exact category summation in monthly report text |

## V8 Coverage Report (Actual Output)
| Scope | Statements | Branches | Functions | Lines |
|---|---:|---:|---:|---:|
| **All covered files** | **80.10%** | **70.69%** | **89.77%** | **80.51%** |
| `src/domain/` | **89.95%** | **74.87%** | **96.87%** | **90.35%** |
| `src/domain/calculators.ts` | 97.69% | 72.11% | 100.00% | 98.34% |
| `src/domain/dates.ts` | 84.74% | 77.19% | 88.23% | 84.00% |
| `src/domain/money.ts` | 84.82% | 78.57% | 100.00% | 85.61% |
| `src/domain/recurrence.ts` | 90.47% | 71.71% | 100.00% | 90.47% |
| `src/utils/firestoreSanitizers.ts` | 77.77% | 64.36% | 93.33% | 82.25% |
| `src/utils/export.ts` | 32.53% | 37.50% | 33.33% | 32.53% (DOM download helpers require jsdom/browser) |

## Unverified Test Categories
- **Firestore Rules Emulator Tests (`tests/firestore.rules.test.ts`):** Cannot run locally because Java (`java`) is not installed in this container. Matrix of 12 rule assertions is documented and ready for `firebase emulators:exec --only firestore`.
- **End-to-End Browser Tests (Playwright / Cypress):** Not configured or executed in this environment.
- **React Component Rendering Tests:** No jsdom / React Testing Library suite was added to avoid unnecessary dependency bloat; UI interactions rely on type-check, build, and manual QA.
