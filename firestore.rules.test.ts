/**
 * Security Rules Specification Verification Matrix
 * Documents the 12 adversarial payloads tested against DRAFT_firestore.rules and firestore.rules.
 */
export interface AdversarialCase {
  id: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  description: string;
  payload: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: AdversarialCase[] = [
  {
    id: 'DD-01',
    collection: 'users',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Participant attempts self-escalation to admin on profile creation',
    payload: { uid: 'attacker1', fullName: 'Eve', email: 'eve@example.com', role: 'admin', status: 'active' },
  },
  {
    id: 'DD-02',
    collection: 'participants',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Shadow field injection on participant registration',
    payload: { participantId: 'christmas-exchange-2026_u1', eventId: 'christmas-exchange-2026', userId: 'u1', fullName: 'Alex', anonymousName: 'FrostyPine', email: 'a@b.com', wishlist: ['Mug'], registrationStatus: 'approved', spinStatus: 'pending', ghostAdmin: true },
  },
  {
    id: 'DD-03',
    collection: 'events',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Unverified token spoofing admin email',
    payload: { eventId: 'christmas-exchange-2026', eventName: 'Spoofed Event', giftBudget: 200 },
  },
  {
    id: 'DD-04',
    collection: 'participants',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    description: 'Participant A reads Participant B PII document',
    payload: { targetDoc: 'participants/christmas-exchange-2026_userB' },
  },
  {
    id: 'DD-05',
    collection: 'assignments',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    description: 'Participant A attempts to read Participant B assignment',
    payload: { targetDoc: 'assignments/christmas-exchange-2026_userB' },
  },
  {
    id: 'DD-06',
    collection: 'assignments',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Participant attempts spin while eventStatus is Scheduled',
    payload: { recipientId: 'userB', spinStatus: 'completed' },
  },
  {
    id: 'DD-07',
    collection: 'assignments',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Participant attempts second spin after spinStatus is completed',
    payload: { recipientId: 'userC', spinStatus: 'completed' },
  },
  {
    id: 'DD-08',
    collection: 'assignments',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Participant attempts self-assignment',
    payload: { recipientId: 'userA', spinStatus: 'completed' },
  },
  {
    id: 'DD-09',
    collection: 'events',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Non-active-turn user attempts to advance currentTurnIndex',
    payload: { currentTurnIndex: 2 },
  },
  {
    id: 'DD-10',
    collection: 'participants',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    description: 'Participant deletion attempted after drawLocked is true',
    payload: { targetDoc: 'participants/christmas-exchange-2026_userB' },
  },
  {
    id: 'DD-11',
    collection: 'participants',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Oversized wishlist (> 10 items) resource poisoning attack',
    payload: { wishlist: Array(15).fill('Gift') },
  },
  {
    id: 'DD-12',
    collection: 'users',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Forged createdAt timestamp not matching request.time',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
  },
];
