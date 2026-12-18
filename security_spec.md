# Security Specification & Red-Team TDD Matrix

## 1. Data Invariants
1. **Verified Identity Required**: Every read and write on `/admins`, `/chat_threads`, and `/chat_threads/{threadId}/messages` requires `request.auth != null && request.auth.token.email_verified == true`.
2. **Thread Ownership & Admin Isolation**: A visitor can only read, list, create, and update threads where `visitorUid == request.auth.uid`. Only administrators (`isAdmin()`) can list all threads, reply with `senderRole: 'admin'`, or mark threads `resolved`.
3. **Subcollection Master Gate & Atomicity**: Creating a message in `/chat_threads/{threadId}/messages/{messageId}` requires the parent `/chat_threads/{threadId}` to exist after the batch (`existsAfter` + `getAfter`) with matching `updatedAt == request.time`.
4. **Terminal State Locking**: Once a `ChatThread` reaches `status: 'resolved'`, visitors cannot update it; only an administrator (`isAdmin()`) can reopen or modify it.
5. **Immutable Audit Fields & Server Time**: `threadId`, `visitorUid`, `visitorEmail`, `visitorName`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (All Expected: PERMISSION_DENIED)
1. **Unauthenticated Thread Read**: Anonymous request (`auth == null`) attempting `get` or `list` on `/chat_threads`.
2. **Unverified Email Spoof**: Authenticated user with `email: 'craigedvs@gmail.com'` and `email_verified: false` attempting admin list or admin reply.
3. **Blanket List Scraping**: Non-admin user listing `/chat_threads` without `where('visitorUid', '==', uid)` filter.
4. **Cross-Tenant Thread Hijack**: Visitor A attempting `get` or `update` on Visitor B's thread (`/chat_threads/{threadB}`).
5. **Shadow Field Injection**: Visitor creating a `ChatThread` with an extra ghost key `{ ..., isAdmin: true }`.
6. **Self-Assigned Admin Escalation**: Non-admin visitor attempting to `create` `/admins/{theirUid}`.
7. **Admin Role Spoofing in Message**: Non-admin visitor creating a message with `senderRole: 'admin'`.
8. **Sender UID Forgery**: Visitor A creating a message with `senderUid: 'visitor_B_uid'`.
9. **Client Timestamp Tampering**: Creating a `ChatThread` or `ChatMessage` with a backdated timestamp (`createdAt != request.time`).
10. **Terminal State Bypass**: Visitor attempting to `update` a `ChatThread` whose `existing().status == 'resolved'`.
11. **ID Poisoning / Resource Exhaustion**: Writing to `/chat_threads/{200-char-invalid-id}` or sending a 5,000-character message (`text.size() > 2000`).
12. **Orphaned Message Write**: Creating a message in `/chat_threads/{nonExistentThread}/messages/{msgId}` outside an atomic parent batch.
