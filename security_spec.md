# Vaulto Firestore Security Specification

## 1. Data Invariants

1. **PII Isolation**: `/users/{userId}` stores the user's `email` and is readable/writable strictly by `request.auth.uid == userId`. No collection listing on `/users` is permitted.
2. **Verified Identity**: All writes (create, update, delete) require `request.auth != null && request.auth.token.email_verified == true`.
3. **Immutable Ownership & Timestamps**: `uid`, `createdBy`, `ownerId`, `userId`, and `createdAt` cannot be modified after creation. `createdAt` must equal `request.time`.
4. **Atomic Family Membership**: Creating a family writes `/families/{familyId}` with `members: [request.auth.uid]` and updates `/users/{uid}.familyId` in a single batch. Joining or leaving a family updates `members` (bounded to 20) and `/users/{uid}.familyId` atomically via `getAfter(...)`.
5. **No Family Enumeration**: `allow list` on `/families` requires `request.auth.uid in resource.data.members`. Only a single-document `get` by secret Family ID is allowed for joining.
6. **Personal vs. Family Expenses**: Personal expenses require `familyId == ''` and are readable only by `userId == request.auth.uid`. Family expenses require `familyId` to reference an existing family whose `members` includes `request.auth.uid`.
7. **Owner-Editable Expenses**: Expenses can only be updated or deleted by their author (`userId == request.auth.uid`), with `spaceType`, `familyId`, `userId`, and `createdAt` locked as immutable.
8. **Owner-Scoped Subcollections**: All user subcollections (`/categories`, `/reminders`, `/plans`, `/incomes`, `/categoryBudgets`, `/splits`) are strictly restricted to `request.auth.uid == userId`.
9. **Strict Key & Size Bounds**: Every document enforces exact `keys().hasAll(...)` / `keys().hasOnly(...)` on create, `diff().affectedKeys().hasOnly(...)` on update, and `.size()` bounds on every string, map, and array.

## 2. The "Dirty Dozen" Attack Payloads (All Must Be Denied)

1. **Spoofed User Creation**: Create `/users/victimUid` as `attackerUid` with `uid: "victimUid"`.
2. **Shadow Field on Profile**: Create `/users/attackerUid` with extra field `isAdmin: true`.
3. **Unverified Email Write**: Create, update, or delete any document when `request.auth.token.email_verified == false`.
4. **Cross-User Profile Read**: `get` `/users/victimUid` or `list` `/users` as `attackerUid`.
5. **Family Enumeration**: `list` `/families` without `where('members', 'array-contains', uid)`.
6. **Family Hijack Update**: Update `/families/{familyId}` as a non-member changing `monthlyBudget` or `name`.
7. **Multi-Member Injection on Join**: Join `/families/{familyId}` appending 2 UIDs or removing an existing member.
8. **Oversized Family Name**: Create `/families/{familyId}` with `name` > 30 characters.
9. **Spoofed Budget Key**: Create `/budgets/victimUid_12_2026` as `attackerUid`.
10. **Personal Expense Snooping**: `get` or `list` another user's `PERSONAL` expense.
11. **Fake Family Expense**: Create a `FAMILY` expense referencing a `familyId` the caller does not belong to.
12. **Expense Tampering & Value Poisoning**: Update another user's expense, mutate `userId`/`spaceType`/`familyId`, or set `amount: 1000000` (exceeding `999999`) or `note` > 100 characters.
