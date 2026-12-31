# Vaulto Firestore Security Specification

## 1. Data Invariants

1. **PII Isolation**: `/users/{userId}` stores the user's `email` and is readable/writable strictly by `request.auth.uid == userId`. No collection listing on `/users` is permitted.
2. **Public Profile & Unique Username Directory**: `/publicProfiles/{userId}` stores non-PII public identity fields (`uid`, `name`, `username`, `emoji`, `photoUrl`, `updatedAt`) readable by single-doc `get` only (`list: if false`) so admins can look up members by User ID without accessing emails. `/usernames/{usernameId}` maps unique lowercase usernames (`^[a-z0-9_]{3,20}$`) to `{ username, uid, name, emoji, photoUrl, createdAt }` (`allow update: if false`, `allow delete` only by owning `uid`) to guarantee global username uniqueness.
3. **Verified Identity**: All writes (create, update, delete) require `request.auth != null && request.auth.token.email_verified == true`.
4. **Immutable Ownership & Timestamps**: `uid`, `createdBy`, `ownerId`, `userId`, and `createdAt` cannot be modified after creation. `createdAt` / `updatedAt` must equal `request.time`.
5. **Admin-Controlled Family Membership & RBAC**: Creating `/families/{familyId}` initializes `members: [request.auth.uid]` and `admins: [request.auth.uid]`. Direct self-joining on `/families/{familyId}` is forbidden. Only family admins can approve/add members, remove members, rename the group, update family budget, or promote/demote/switch admins (ensuring at least 1 admin always remains while members exist, and all admins are valid family members).
6. **Join Request Approval Gate**: Non-members requesting to join `/families/{familyId}` create `/families/{familyId}/joinRequests/{uid}` (`uid == request.auth.uid`, `status == 'PENDING'`). Only family admins can list/read/delete-to-approve-or-reject join requests; requesters can only read or cancel their own request.
7. **No Family Enumeration**: `allow list` on `/families` requires `request.auth.uid in resource.data.members`, allowing authenticated users to reliably recover their active families upon re-login without exposing other families.
8. **Personal vs. Family Expenses**: Personal expenses require `familyId == ''` and are readable only by `userId == request.auth.uid`. Family expenses require `familyId` to reference an existing family whose `members` includes `request.auth.uid`.
9. **Owner-Editable Expenses & Owner Subcollections**: Expenses are editable/deletable only by their author (`userId == request.auth.uid`). User subcollections (`/categories`, `/reminders`, `/plans`, `/incomes`, `/categoryBudgets`, `/splits`, `/vaults`, `/netWorthItems`, `/templates`, `/trips`, `/receipts`) are strictly owner-only. Receipt photos stay locally in browser IndexedDB rather than Firestore documents.

## 2. The "Dirty Dozen" Attack Payloads (All Must Be Denied)

1. **Spoofed User Creation**: Create `/users/victimUid` as `attackerUid` with `uid: "victimUid"`.
2. **Shadow Field on Profile**: Create `/users/attackerUid` with extra field `isAdmin: true`.
3. **Unverified Email Write**: Create, update, or delete any document when `request.auth.token.email_verified == false`.
4. **Username Stealing / Overwrite**: Create or delete `/usernames/taken_name` when `existing().uid != request.auth.uid`, or list `/usernames` to scrape users.
5. **Cross-User Profile / Public Directory Scraping**: `get` `/users/victimUid`, `list` `/users`, or `list` `/publicProfiles` as `attackerUid`.
6. **Unauthorized Self-Join on Family**: Non-member updates `/families/{familyId}` to append themselves to `members` without admin approval.
7. **Non-Admin Privilege Escalation**: A non-admin family member updates `/families/{familyId}` to add themselves to `admins`, remove an admin, or remove another member.
8. **Removing Last Admin**: Admin updates `/families/{familyId}` to set `admins: []` while `members.size() > 0`, or adds a non-member UID to `admins`.
9. **Fake / Spoofed Join Request**: User creates `/families/{familyId}/joinRequests/victimUid` as `attackerUid`, or lists all `joinRequests` as a non-admin.
10. **Malicious Photo URL Injection**: Write `photoUrl: "javascript:alert(1)"` or a >20 KB blob to `/users/{uid}`, `/publicProfiles/{uid}`, or `/usernames/{id}`.
11. **Fake Family Expense**: Create a `FAMILY` expense referencing a `familyId` the caller does not belong to.
12. **Expense Tampering & Value Poisoning**: Update another user's expense, mutate `userId`/`spaceType`/`familyId`, or set `amount: 1000000` (exceeding `999999`) or `note` > 100 characters.
