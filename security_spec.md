# NAVARAS Security Specification

## 1. Core Data Invariants
1. **PII Isolation**: `email` and `phone` live exclusively in `/users/{userId}/private/info` and are readable only by `owner` or verified `admin`. Public `/users/{userId}` profiles expose only opt-in fields when `isPublic == true`.
2. **Role Integrity**: No user may create or escalate their own `role` field to `'admin'`. Admin privileges require either a trusted `/admins/{uid}` document or the verified bootstrap email (`cgsohub@gmail.com` with `email_verified == true`).
3. **Project Ownership & Moderation**: Student-submitted projects always start with `status: 'pending'`, `featured: false`, `likesCount: 0`, `commentsCount: 0`, and `ownerId == request.auth.uid`. Only admins can approve/reject/feature projects.
4. **Immutable Ownership & Timestamps**: `ownerId`, `userId`, `authorId`, `fromUid`, and `createdAt` cannot change after creation. Server timestamps (`request.time`) are enforced.
5. **Query Security**: Collection `list` rules on private collections (`registrations`, `notifications`, `saved_projects`, `connection_requests`, `contact_messages`) strictly evaluate `resource.data` or `isAdmin()`.
6. **Public Showcase Filtering**: Public `list` on `/projects` only returns `status == 'approved'` unless requester is the project owner or an admin.

## 2. The "Dirty Dozen" Attack Payloads
1. **Role Escalation Create**: Creating `/users/u1` with `{ role: "admin" }`. -> DENIED
2. **Shadow Field Injection**: Updating `/users/u1` with `{ displayName: "A", isVerified: true }`. -> DENIED
3. **Email Spoof Admin**: Reading `/contact_messages` with matching admin email but `email_verified: false`. -> DENIED
4. **PII Cross-Read**: User `u2` reading `/users/u1/private/info`. -> DENIED
5. **Orphan Project Like**: Creating `/projects/nonexistent/likes/u1`. -> DENIED
6. **Spoofed Project Author**: Creating `/projects/p1` with `ownerId: "victimUid"`. -> DENIED
7. **Self-Approval Project**: Student updating `/projects/p1` with `{ status: "approved", featured: true }`. -> DENIED
8. **Fake Event Counter**: Non-admin updating `/events/e1` with `{ capacity: 99999 }`. -> DENIED
9. **Path ID Poisoning**: Creating `/events/` with 200-char ID or invalid chars `../../x`. -> DENIED
10. **Contact Message Snooping**: Non-admin calling `list` on `/contact_messages`. -> DENIED
11. **Oversized String DoS**: Submitting `/contact_messages` with a 10KB `message`. -> DENIED
12. **Client Timestamp Forgery**: Creating `/announcements/a1` with arbitrary past `createdAt`. -> DENIED
