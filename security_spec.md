# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Strict Role Integrity**: No user may set `role: "admin"` on `/users/{uid}` or create `/admins/{uid}` unless already verified as the bootstrapped admin (`purpleartstation@gmail.com` with `email_verified == true`) or listed in `/admins`.
2. **PII Isolation**: User emails and wishlists in `/users` and `/participants` are readable ONLY by the document owner (`uid == request.auth.uid`) or a verified Admin. Other participants read only `/roster` (`displayName`, `spinStatus`).
3. **Pre-Draw Locking**: Once `/events/{eventId}.drawLocked == true`, participants cannot be added, edited, or deleted, and `turnOrder` cannot be overwritten.
4. **Assignment Isolation & One-Time Spin**: `/assignments/{assignmentId}` can ONLY be read by the giver (`giverId == request.auth.uid`) or an Admin. A participant can transition their assignment from `spinStatus == "pending"` to `"completed"` exactly once, only when `eventStatus == "Spin in Progress"`, and `recipientId` must never equal `request.auth.uid`.
5. **Atomic Cross-Collection Sync**: Creating a participant requires matching `/roster` creation or valid event registration state; completing a spin atomically updates both `/assignments` and `/participants` (`getAfter`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Privilege Escalation on Signup**: `POST /users/attacker` with `{ role: "admin" }` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection**: `POST /participants/ev_u1` with `{ ...validFields, isVIP: true }` -> `PERMISSION_DENIED`.
3. **Email Spoofing Admin**: Unverified email token claiming `purpleartstation@gmail.com` (`email_verified: false`) writing `/events/ev1` -> `PERMISSION_DENIED`.
4. **Cross-User PII Read**: Participant A calling `getDoc(/participants/ev_userB)` or `getDocs(collection(db, "participants"))` -> `PERMISSION_DENIED`.
5. **Cross-User Assignment Snooping**: Participant A calling `getDoc(/assignments/ev_userB)` -> `PERMISSION_DENIED`.
6. **Early Spin Before Event Active**: Participant A updating `/assignments/ev_userA` when `eventStatus == "Scheduled"` -> `PERMISSION_DENIED`.
7. **Double Spin Replay**: Participant A updating `/assignments/ev_userA` when `existing.spinStatus == "completed"` -> `PERMISSION_DENIED`.
8. **Self-Assignment Tampering**: Participant A updating `/assignments/ev_userA` with `{ recipientId: "userA" }` -> `PERMISSION_DENIED`.
9. **Turn Queue Hijack**: Participant B incrementing `currentTurnIndex` on `/events/ev` when `turnOrder[currentTurnIndex] == "userA"` -> `PERMISSION_DENIED`.
10. **Post-Draw Participant Tampering**: Admin or Participant deleting or adding `/participants` after `drawLocked == true` -> `PERMISSION_DENIED`.
11. **Resource Poisoning (Oversized String / Unbounded Array)**: Creating `/participants` with 500KB `fullName` or 25 wishlist items -> `PERMISSION_DENIED`.
12. **Client Timestamp Forgery**: Creating `/users/u1` with backdated `createdAt` (`!= request.time`) -> `PERMISSION_DENIED`.
