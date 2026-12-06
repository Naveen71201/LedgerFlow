# Security Specification & Payload TDD — LedgerFlow

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document in `/users/{userId}` and its subcollections (`accounts`, `categories`, `transactions`, `goals`, `alerts`, `alertRules`) belongs strictly to `request.auth.uid == userId` with verified email (`request.auth.token.email_verified == true` on writes) and matching `ownerId == request.auth.uid`.
2. **Referential Integrity**: A `Transaction` cannot be created unless its `accountId` references an existing document in `/users/{userId}/accounts/{accountId}`.
3. **Immutable Ownership & Temporal Integrity**: `uid`/`ownerId` and `createdAt` cannot be modified after creation. `createdAt` and `updatedAt` must equal `request.time`.
4. **Strict Field Boundaries**: No shadow fields (`data.keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update), bounded string lengths (`<= 320`), positive amounts where required, and valid document IDs (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars).
5. **Terminal State Locking**: Once a `SavingsGoal` reaches `status == 'completed'`, subsequent updates are rejected.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-User Profile Read**: Authenticated User B attempts `get(/users/userA)`. Expected: `PERMISSION_DENIED`.
2. **Unverified Email Write**: User A with `email_verified: false` attempts to create a `BankAccount`. Expected: `PERMISSION_DENIED`.
3. **Identity Spoofing on Transaction Create**: User A sets `ownerId: "userB"` inside `/users/userA/transactions/tx1`. Expected: `PERMISSION_DENIED`.
4. **Shadow Field Injection on Create**: User A includes `isAdmin: true` in a new `BudgetCategory`. Expected: `PERMISSION_DENIED`.
5. **Orphaned Transaction Create**: User A creates a `Transaction` referencing a non-existent `accountId: "missing-acct"`. Expected: `PERMISSION_DENIED`.
6. **Client Timestamp Forgery**: User A passes a backdated `createdAt` instead of `serverTimestamp()` (`request.time`). Expected: `PERMISSION_DENIED`.
7. **Immutable Owner Mutation on Update**: User A updates `ownerId` on an existing `BankAccount`. Expected: `PERMISSION_DENIED`.
8. **Shadow Update / Unlisted Key Mutation**: User A attempts to alter `createdAt` alongside `balance` on `BankAccount` update. Expected: `PERMISSION_DENIED`.
9. **Value Type Poisoning**: User A updates `Transaction.amount` to a string `"999"` or negative `-50`. Expected: `PERMISSION_DENIED`.
10. **ID Poisoning / Resource Exhaustion**: User A attempts to create `/users/userA/categories/${'a'.repeat(200)}`. Expected: `PERMISSION_DENIED`.
11. **Terminal State Bypass on Completed Goal**: User A updates `currentAmount` on a `SavingsGoal` whose `status` is `'completed'`. Expected: `PERMISSION_DENIED`.
12. **Blanket List Query Scraping**: User B attempts `list` on `/users/userA/transactions`. Expected: `PERMISSION_DENIED`.
