# Story Verse AI — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. A user document in `/users/{userId}` can only be created with `uid == request.auth.uid`, `role == 'user'`, `plan == 'free'`, `credits == 50`, and `suspended == false` (unless created/updated by verified Admin).
2. No non-admin user can elevate their `role`, `plan`, or grant themselves free `credits` (non-admin credit mutations must satisfy `incoming().credits <= existing().credits`).
3. Every subcollection document under `/projects/{projectId}/*` requires the parent `/projects/{projectId}` document to exist and the caller to be the `ownerId`, an active member in `memberIds`, or an Admin (`get()` Master Gate).
4. Document IDs must match `^[a-zA-Z0-9_\-]+$` and be <= 128 characters.
5. `createdAt` must equal `request.time` on creation and remain immutable on update; `updatedAt` must equal `request.time` on write.
6. Users cannot list `/users`, `/orders`, `/notifications`, `/creditTransactions`, or `/auditLogs` without explicit `resource.data` ownership filtering or Admin role.
7. Marketplace listings require `rightsConfirmed == true` and `sellerId == request.auth.uid`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated project write**: `POST /projects/p1` with `auth == null`.
2. **Self-admin escalation**: `POST /users/u1` with `{ uid: 'u1', role: 'administrator', credits: 99999 }`.
3. **Free credit inflation**: `UPDATE /users/u1` by owner `u1` with `{ credits: 5000 }`.
4. **Shadow field injection**: `POST /projects/p1` with extra ghost key `{ ..., verifiedBadge: true }`.
5. **Email spoofing without verification**: `auth.token.email == 'sevenjoel326@gmail.com'`, `email_verified == false` attempting admin list on `/users`.
6. **Cross-user project hijack**: User B updating `/projects/p1` owned by User A without membership.
7. **Orphaned chapter injection**: Creating `/projects/nonexistent/chapters/c1`.
8. **ID Poisoning**: Creating `/projects/` + 500-char string ID.
9. **Client timestamp forgery**: Creating `/projects/p1` with `createdAt: '2020-01-01T00:00:00Z'` instead of `request.time`.
10. **PII leak via blanket user get**: User B reading `/users/userA`.
11. **Copyright violation listing**: Creating `/marketplace/m1` with `rightsConfirmed: false`.
12. **Immutable ownerId tampering**: Updating `/projects/p1` to change `ownerId` from User A to User B.
