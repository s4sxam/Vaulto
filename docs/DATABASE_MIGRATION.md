# Database Compatibility & Migration Strategy

## Backward Compatibility Guarantee
No existing Firestore documents need to be mutated, deleted, or re-keyed. All monetary fields remain standard JSON numbers representing INR major units rounded deterministically to 2 decimal places (`paise` precision).

## Reminder Schema Evolution
Legacy reminder documents contain:
```json
{
  "id": "...",
  "title": "Rent",
  "amount": 12000,
  "dueDay": 5,
  "frequency": "MONTHLY",
  "categoryName": "Bills",
  "categoryEmoji": "icon:bolt",
  "note": "",
  "lastPaidMonth": "4-2026",
  "createdAt": "<Timestamp>"
}
```
New optional fields added in `src/types/models.ts`, `src/data/plannerRepository.ts`, `firebase-blueprint.json`, and `firestore.rules`:
- `dueDate?: string` (`YYYY-MM-DD`, optional explicit date for `ONCE` reminders)
- `paidOccurrenceKeys?: string[]` (bounded to most recent 60 entries: `M-YYYY`, `W-YYYY-MM-DD`, or `once`)
- `skippedOccurrenceKeys?: string[]` (bounded to most recent 60 entries)
- `completed?: boolean` (permanent completion flag for `ONCE` reminders)

### Compatibility Behavior
- Existing `MONTHLY` reminders with only `lastPaidMonth: "M-YYYY"` are automatically recognized as paid for that month in `isOccurrencePaid()`.
- Updating a reminder writes both the new `paidOccurrenceKeys` array and a valid legacy `lastPaidMonth` string (`M-YYYY` or `""`).
- Existing `ONCE` reminders with a non-empty `lastPaidMonth` are treated as permanently completed so they never regenerate.

## Required Manual Deployment Steps (Owner Approval Required)
1. Review and deploy updated security rules from `/firestore.rules`:
   - Clients calling `setReminderOccurrenceState` write `paidOccurrenceKeys`, `skippedOccurrenceKeys`, and `completed`. **Until the updated `firestore.rules` are deployed live, those new fields will be rejected by the older strict `hasOnly(...)` allow-list in production.**
2. Deploy composite indexes from `/firestore.indexes.json`:
   - `expenses`: `(userId, spaceType, year, month)`
   - `expenses`: `(familyId, spaceType, year, month)`
   - `incomes`: `(year, month)`
3. Once composite indexes reach `READY` status in Firebase Console, transition `budgetRepository` month queries from client-side filtering (`limit(1000)`) to compound server-side `where()` clauses to cut unnecessary Firestore read volume.

## Local Storage Migration Note
Client preferences moved from global keys to UID-scoped keys:
- `vaulto_privacy` -> `vaulto_privacy_<uid>`
- `vaulto_rollover` -> `vaulto_rollover_<uid>`
- `vaulto_income_templates` -> `vaulto_income_templates_<uid>`

Users will start with default values once on their next sign-in and retain isolated preferences per account thereafter. Global legacy keys are no longer read so one user's settings can never leak to another user on a shared device.
