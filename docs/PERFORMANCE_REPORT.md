# Performance Report

## Build & Bundle Comparison (Measured via `npm run build`)
| Metric | Baseline (Before) | Current (After) | Delta |
|---|---:|---:|---|
| Entry JS bundle (`index-*.js`, raw) | 2,426.25 kB | 489.49 kB | **-79.8%** (-1,936.76 kB) |
| Entry JS bundle (`index-*.js`, gzip) | 598.13 kB | 146.58 kB | **-75.5%** (-451.55 kB) |
| CSS bundle (`index-*.css`, raw / gzip) | 93.14 kB / 14.68 kB | 93.67 kB / 14.77 kB | +0.53 kB / +0.09 kB |
| Production build time (`tsc -b && vite build`) | 12.07 s | 10.83 s | -1.24 s |
| PWA precache entries / total size | 17 / 2,491.10 KiB | 41 / 2,511.22 KiB | +20.12 KiB (split chunks) |

## Code-Split Production Chunks (`npm run build`)
| Chunk | Raw Size | Gzip Size | Loading Strategy |
|---|---:|---:|---|
| `index-BVDPo_Oc.js` | 489.49 kB | 146.58 kB | Initial entry (now < 500 kB) |
| `vendor-firebase-2vi9D4Js.js` | 740.93 kB | 187.53 kB | Cached vendor chunk |
| `vendor-recharts-C2A_ojWt.js` | 556.49 kB | 159.46 kB | Vendor chart chunk (used by Analytics/Home/Tools charts) |
| `vendor-icons-CXh_At8T.js` | 62.68 kB | 16.44 kB | Shared Lucide icon chunk |
| `vendor-react-Dik-E76y.js` | 0.04 kB | 0.06 kB | Effectively empty (Rollup kept React inside `index`) |
| `ToolsScreen-CjKs3x8s.js` | 156.68 kB | 22.23 kB | Lazy route |
| `LoginScreen-Q4kwBNTo.js` | 71.55 kB | 11.75 kB | Lazy route |
| `SettingsScreen-CXB3hXs8.js` | 62.15 kB | 11.62 kB | Lazy route |
| `HomeScreen-8mM7c8cC.js` | 60.32 kB | 11.61 kB | Lazy route |
| `AnalyticsScreen-W9CzBjqt.js` | 52.31 kB | 9.05 kB | Lazy route |
| `PlannerScreen-BSIsQew1.js` | 48.96 kB | 7.58 kB | Lazy route |
| `FamilyScreen-C1IRnXNo.js` | 30.86 kB | 5.54 kB | Lazy route |
| `AddExpenseScreen-BlzShNFZ.js` | 22.75 kB | 4.89 kB | Lazy route |
| `FamilySetupScreen-Bu9MLWeD.js` | 17.03 kB | 3.65 kB | Lazy route |
| `ProfileSetupScreen-B71JQTsl.js` | 13.17 kB | 3.29 kB | Lazy route |

## Runtime Optimizations Applied
- Memoized `VaultoContext` provider value with `useMemo` so toast timers and unrelated local state ticks no longer force tree-wide re-renders.
- Narrowed `getPublicProfiles` `useEffect` dependencies in `VaultoContext.tsx` from the full `family` object reference to primitive fields (`uid`, `memberListKey`, `profilePhotoUrl`, `profileUsername`, `profileName`, `profileEmoji`).
- Moved `authRepository.syncFamilyLink` out of the `onSnapshot` callback to a guarded `useEffect`.
- Replaced sequential per-line expense writes in `AddExpenseScreen.tsx` with a single atomic `writeBatch` (`addExpensesBatch`).

## Remaining Performance Opportunities & Unverified Metrics
- **Large Vendor Chunks:** `vendor-firebase` (740.93 kB raw) and `vendor-recharts` (556.49 kB raw) still trigger Rollup's 500 kB chunk warning; both are long-term cacheable vendor chunks, and splitting Recharts chart screens further or dynamically importing `recharts` inside `ToolsScreen` tabs could cut initial chart load.
- **Unverified Live Metrics:** Lighthouse scores, Core Web Vitals (LCP/INP/CLS), and throttled network timings were not run in this container and are **unverified**.
