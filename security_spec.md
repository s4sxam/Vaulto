# Vaulto Firestore Security Specification

## 1. Data Invariants

1. **PII Isolation**: `/users/{userId}` stores the user's `email` and is readable/writable strictly by `request.auth.uid == userId`. No collection listing on `/users` is permitted.
2. **Verified Identity**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Immutable Ownership & Timestamps**: `uid`, `createdBy`, `ownerId`, `userId`, and `createdAt` cannot be modified after creation. `createdAt` must equal `request.time`.
4. **Atomic Family Membership**: Creating a family writes `/families/{familyId}` with `members: [request.auth.uid]` and updates `/users/{uid}.familyId` in a single batch. Joining a family appends only the caller's own UID to `members` (capped at 20) and updates `/users/{uid}.familyId` atomically.
5. **No Family Enumeration**: `allow list` on `/families` requires `request.auth.uid in resource.data.members`. Only a single-document `get` by secret Family ID UUID is allowed for joining.
6. **Personal vs. Family Expenses**: Personal expenses require `familyId == ''` and are readable only by `userId == request.auth.uid`. Family expenses require `familyId` to reference an existing family whose `members` includes `request.auth.uid`.
7. **Immutable Expenses**: Expenses cannot be updated once created; only the author (`userId == request.auth.uid`) may delete an expense.
8. **Strict Key & Size Bounds**: Every document enforces exact `keys().hasAll(...)` / `keys().hasOnly(...)` on create, `diff().affectedKeys().hasOnly(...)` on update, and `.size()` bounds on every string and array.

## 2. The "Dirty Dozen" Attack Payloads (All Must Be Denied)

1. **Spoofed User Creation**: Create `/users/victimUid` as `attackerUid` with `uid: "victimUid"`.
2. **Shadow Field on Profile**: Create `/users/attackerUid` with extra field `isAdmin: true`.
3. **Unverified Email Write**: Create any document when `request.auth.token.email_verified == false`.
4. **Cross-User Profile Read**: `get` `/users/victimUid` as `attackerUid`.
5. **Family Enumeration**: `list` `/families` without `where('members', 'array-contains', uid)`.
6. **Family Hijack Update**: Update `/families/{familyId}` as a non-member changing `monthlyBudget`.
7. **Multi-Member Injection on Join**: Join `/families/{familyId}` appending 2 UIDs or removing an existing member.
8. **Oversized Family Name**: Create `/families/{familyId}` with `name` > 30 characters.
9. **Spoofed Budget Key**: Create `/budgets/victimUid_12_2026` as `attackerUid`.
10. **Personal Expense Snooping**: `get` or `list` another user's `PERSONAL` expense.
11. **Fake Family Expense**: Create a `FAMILY` expense referencing a `familyId` the caller does not belong to.
12. **Expense Mutation / Value Poisoning**: Update an existing expense amount or create an expense with `amount: 1000000` (exceeding `999999`) or `note` > 100 characters.
