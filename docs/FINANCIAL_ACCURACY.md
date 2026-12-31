# Financial Accuracy Engine Report

## Design & Policy
All monetary arithmetic is centralized in `src/domain/money.ts` using **integer minor units** (paise for INR; `10^minorUnits` for supported currencies).

### Supported Currencies (`CURRENCY_SPECS`)
- `INR` (`₹`, 2 minor units, `en-IN`) — default
- `USD` (`$`, 2 minor units, `en-US`)
- `EUR` (`€`, 2 minor units, `en-DE`)
- `GBP` (`£`, 2 minor units, `en-GB`)
- `AED` (`د.إ`, 2 minor units, `en-AE`)
- `JPY` (`¥`, 0 minor units, `ja-JP`)

Mixing currencies in `addMoney` / `subtractMoney` throws `MoneyValidationError('CURRENCY_MISMATCH')`.

### Rounding Policy
- Decimal strings and finite numbers are parsed via decimal string manipulation and `BigInt` using **HALF_UP rounding** (`toMinorUnits`), avoiding binary multiplication errors such as `1.005 * 100 === 100.49999999999999`.
- `assertValidAmount()` strictly rejects `NaN`, `Infinity`, non-numeric types, negative/zero values (below `min`), and values exceeding configured bounds with typed `MoneyValidationError` instead of silently clamping.

### Deterministic Split Reconciliation
- **Equal Split (`splitAmountEqual`):** Allocates `Math.floor(totalMinor / count)` to every participant and distributes the remaining minor units (`totalMinor - base * count`) deterministically to the earliest participants.
- **Percentage Split (`splitAmountByPercent`):** Uses the largest-remainder (Hamilton) method with deterministic index tie-breaking.
- **Strict Validation (`validateAndReconcileSplit`):** Enforces 1–20 participants, non-empty trimmed names, case-insensitive uniqueness, non-negative bounded shares, and exact `sumMinor === totalMinor` reconciliation.

## Acceptance Criteria Verification (Vitest)
| Requirement | Verified Test | Result |
|---|---|---|
| `₹0.10 + ₹0.20 === ₹0.30` | `money.test.ts`: `addAmounts(0.1, 0.2)`, `sumAmounts([0.1, 0.2])`, `addMoney(makeMoney('0.10'), makeMoney('0.20'))` | PASS (`0.3` / `30` minor) |
| `₹100 / 3` reconciles exactly to `₹100` | `money.test.ts`: `splitAmountEqual(100, 3)` -> `[33.34, 33.33, 33.33]`, sum `100` | PASS |
| No rounding edge-case drift on `1.005` | `money.test.ts`: `toMinorUnits(1.005) === 101`, `roundAmount(1.005) === 1.01` | PASS |
| Rejects duplicate split participants & mismatch | `money.test.ts`: `validateAndReconcileSplit` throws on duplicate names and `₹99.50 !== ₹100` | PASS |
| Eliminated silent tolerance mismatches in UI | `SplitHistoryCard.tsx` (removed `₹1.00` gap) & `AddExpenseScreen.tsx` (removed `₹0.50` gap; switched to atomic `writeBatch`) | PASS |
| Eliminated silent planned-buy truncation | `VaultoContext.tsx`: replaced `Math.min(plan.targetAmount, 999_999)` with explicit warning toast when exceeding `MAX_EXPENSE_AMOUNT` | PASS |

## Pure Financial Calculators (`src/domain/calculators.ts`)
Extracted from `WealthTools.tsx` and `TaxDebtShopTools.tsx` and covered by unit tests (97.69% statement coverage):
- **SIP / Lump Sum:** Guards zero interest rate and caps horizon safely.
- **FD / RD:** Standard compound interest with configurable quarterly/monthly/annual compounding.
- **India Income Tax (FY 2025-26):** Adds **Section 87A marginal relief** in the New Regime above ₹12,00,000 taxable income (before 4% cess) and surfaces when marginal relief applies in the UI.
- **Multi-Debt Snowball vs Avalanche:** Converted to paise precision with explicit `unpayable: boolean` flag so schedules that cannot clear within 50 years display a warning instead of silently stopping at 600 months.
- **Loan Prepayment:** Computes exact base EMI, interest saved, and months saved in paise precision.

## Date & Timezone Correctness (`src/domain/dates.ts`)
- Replaced `toISOString().slice(0, 10)` in `src/utils/export.ts` and `src/screens/ToolsScreen.tsx` with `formatCalendarDate()` so early-morning IST (`Asia/Kolkata`) entries do not shift to the prior UTC day.
- Calendar day differences use UTC midnight of pure `(year, month, day)` components to stay DST-safe.
