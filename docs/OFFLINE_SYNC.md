# Offline Sync & Account Isolation

## Offline Capabilities (Implemented)
- **Service Worker & PWA Precache:** `vite-plugin-pwa` generates `dist/sw.js` precaching 41 entries (2,511.22 KiB), enabling offline app-shell loading and cached font assets.
- **Firestore Real-Time Sync:** Firebase Firestore handles local caching and reconnect synchronization when connectivity returns.
- **Connection Status Banner (`src/components/OfflineIndicator.tsx`):**
  - When offline: displays `"Offline — viewing cached data"` (`role="status"`, `aria-live="polite"`).
  - When reconnecting after being offline: displays `"Back online — syncing changes"` for 2.6 seconds so users receive clear feedback.
- **Duplicate Submission Guards:** In-flight `Set<string>` refs (`reminderBusyRef`, `planBusyRef`) in `VaultoContext` prevent duplicate reminder toggles and duplicate planned-purchase logs on slow or flaky networks.

## Account Isolation on Shared Devices
- **Local Preferences Keyed by UID:**
  - `vaulto_privacy_<uid>` (VaultoContext)
  - `vaulto_rollover_<uid>` (VaultoContext)
  - `vaulto_income_templates_<uid>` (IncomeSection)
- **Synchronous Sign-Out Purge:** `signOut()` immediately clears active toast timers, `pendingCategoryFilter`, `rolloverAmount`, `activeSpace`, `familySkipped`, `privacyMode`, and `rolloverEnabled` before calling `authRepository.signOut()`. The auth-state listener clears all entity arrays (`expenses`, `familyExpenses`, `reminders`, `plans`, `incomes`, `categoryBudgets`, `splits`, `joinRequests`, `memberPublicProfiles`, `family`, `profile`).

## Known Limitations
- **Full Browser-Side Offline Mutation Queue Testing:** Conflict resolution and multi-tab offline writes have not been E2E-tested in this container (unverified).
- **IndexedDB Clear on Sign-Out:** Vaulto does not forcibly terminate/clear Firestore's persistent IndexedDB cache on sign-out to avoid disrupting single-user offline use; server-side auth rules always enforce strict per-UID access when online.
