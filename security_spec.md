# Security Specification — Advocate Portals & Admin Oversight

## 1. Data Invariants
1. **Master Source of Truth & Ownership**: Every `advocatePrivateProfiles`, `advocateRequests`, `advocateCourtDates`, and `advocateActivities` document belongs to an existing `/advocatePublicProfiles/{advocateId}` whose `ownerUid` matches `request.auth.uid`, unless the actor is a verified Admin.
2. **PII Isolation**: Sensitive fields (`email`, `phone`, `lskPractisingCert`) never appear in `advocatePublicProfiles`; they are isolated inside `advocatePrivateProfiles` and readable only by the profile owner or verified Admin.
3. **Admin Bootstrap & Non-Escalation**: Only the verified runtime admin (`miltonangwenyi@gmail.com` with `email_verified == true`) or existing `/admins/{uid}` members have admin privileges. Non-admins cannot create `/admins/{uid}` records or approve/reject requests.
4. **Immutable Ownership & Timestamps**: `ownerUid`, `advocateId`, and `createdAt` cannot be modified after creation. All `createdAt` / `updatedAt` timestamps must equal `request.time`.
5. **Terminal State Locking**: Once an `advocateRequests` status becomes `'approved'` or `'rejected'`, non-admin users cannot alter it. Once an `advocateCourtDates` status reaches `'heard'` or `'settled'`, non-admin users cannot edit it.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Write**: Writing to `/advocatePublicProfiles/test` with `auth == null`.
2. **Unverified Email Write**: Signed-in user with `email_verified: false` attempting to create an `advocateRequests` doc.
3. **Self-Assigned Admin Escalation**: Non-admin creating `/admins/{uid}` with their own `uid`.
4. **Spoofed Owner Request**: Advocate A (`uid-a`) creating an `advocateRequests` doc with `ownerUid: "uid-b"`.
5. **Self-Approval State Shortcut**: Advocate creating an `advocateRequests` doc with `status: "approved"`.
6. **Post-Approval Tampering**: Advocate modifying `details` or resetting `status` to `"pending"` after an Admin set `status: "approved"`.
7. **Shadow / Ghost Field Injection**: Adding `isVerified: true` or `role: "superadmin"` in `advocatePublicProfiles` update payload.
8. **Cross-Advocate PII Read**: Advocate A calling `get` or `list` on Advocate B's `advocatePrivateProfiles` document.
9. **Blanket List Scraping**: Advocate A running an unfiltered `list` query against `advocateCourtDates` without `where('ownerUid', '==', uid)`.
10. **ID Poisoning**: Creating `/advocateRequests/` with a 300-character or `$bad#id!` document ID.
11. **Value / String Exhaustion**: Updating `advocatePublicProfiles.bio` with a 50,000-character string exceeding `maxLength: 2000`.
12. **Timestamp Forgery**: Creating an `advocateActivities` entry with a backdated `createdAt` timestamp instead of `request.time`.
