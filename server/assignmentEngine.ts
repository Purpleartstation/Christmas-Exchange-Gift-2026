import crypto from 'node:crypto';

export interface EligibleParticipant {
  userId: string;
  fullName: string;
  anonymousName?: string;
  wishlist: string[];
  wishlistImageUrl?: string | null;
}

export interface AssignmentPair {
  giver: EligibleParticipant;
  recipient: EligibleParticipant;
}

export interface SealedAssignmentPayload {
  eventId: string;
  giverId: string;
  giverName: string;
  recipientId: string;
  recipientName: string;
  recipientAnonymousName?: string;
  recipientWishlist: string[];
  recipientWishlistImageUrl?: string | null;
}

// Ephemeral fallback key keeps preview functional when ASSIGNMENT_SEAL_SECRET is not yet set in Secrets.
const FALLBACK_KEY = crypto.randomBytes(32);

function getSealingKey(): Buffer {
  const configured = process.env.ASSIGNMENT_SEAL_SECRET?.trim();
  if (configured && configured.length > 0) {
    return crypto.createHash('sha256').update(configured, 'utf8').digest();
  }
  return FALLBACK_KEY;
}

/**
 * Cryptographically unbiased Fisher-Yates shuffle using crypto.randomInt.
 */
export function cryptoShuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Generates a guaranteed 1-to-1 derangement using Sattolo's algorithm
 * powered by crypto.randomInt. Works for any N >= 2 (odd or even).
 */
export function generateDerangement(participants: readonly EligibleParticipant[]): AssignmentPair[] {
  if (participants.length < 2) {
    throw new Error('At least 2 eligible participants are required to generate assignments.');
  }

  const seenIds = new Set<string>();
  for (const p of participants) {
    if (!p.userId || seenIds.has(p.userId)) {
      throw new Error(`Duplicate or invalid participant ID detected: ${p.userId}`);
    }
    seenIds.add(p.userId);
  }

  const n = participants.length;
  const recipients = [...participants];

  // Sattolo's algorithm produces a uniformly random single-cycle permutation (guaranteed derangement).
  for (let i = n - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i); // strictly < i
    const tmp = recipients[i];
    recipients[i] = recipients[j];
    recipients[j] = tmp;
  }

  const pairs: AssignmentPair[] = participants.map((giver, idx) => ({
    giver,
    recipient: recipients[idx],
  }));

  verifyDerangementInvariants(participants, pairs);
  return pairs;
}

/**
 * Validates all fairness and bijection invariants before returning assignments.
 */
export function verifyDerangementInvariants(
  participants: readonly EligibleParticipant[],
  pairs: readonly AssignmentPair[]
): void {
  if (pairs.length !== participants.length) {
    throw new Error('Assignment count mismatch.');
  }

  const givers = new Set<string>();
  const recipients = new Set<string>();

  for (const pair of pairs) {
    if (pair.giver.userId === pair.recipient.userId) {
      throw new Error(`Self-assignment detected for user ${pair.giver.userId}.`);
    }
    if (givers.has(pair.giver.userId)) {
      throw new Error(`Duplicate giver detected: ${pair.giver.userId}.`);
    }
    if (recipients.has(pair.recipient.userId)) {
      throw new Error(`Duplicate recipient detected: ${pair.recipient.userId}.`);
    }
    givers.add(pair.giver.userId);
    recipients.add(pair.recipient.userId);
  }

  for (const p of participants) {
    if (!givers.has(p.userId) || !recipients.has(p.userId)) {
      throw new Error(`Participant ${p.userId} missing from assignment bijection.`);
    }
  }
}

export function sealAssignment(payload: SealedAssignmentPayload): string {
  const key = getSealingKey();
  const iv = crypto.randomBytes(12);
  const aad = Buffer.from(`${payload.eventId}:${payload.giverId}`, 'utf8');
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(aad);

  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();

  return [
    iv.toString('base64url'),
    tag.toString('base64url'),
    encrypted.toString('base64url'),
  ].join('.');
}

export function unsealAssignment(
  token: string,
  expectedEventId: string,
  expectedGiverId: string
): SealedAssignmentPayload {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid sealed assignment envelope.');
  }

  const [ivB64, tagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64, 'base64url');
  const tag = Buffer.from(tagB64, 'base64url');
  const encrypted = Buffer.from(dataB64, 'base64url');

  const key = getSealingKey();
  const aad = Buffer.from(`${expectedEventId}:${expectedGiverId}`, 'utf8');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAAD(aad);
  decipher.setAuthTag(tag);

  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  const parsed = JSON.parse(decrypted.toString('utf8')) as SealedAssignmentPayload;

  if (parsed.eventId !== expectedEventId || parsed.giverId !== expectedGiverId) {
    throw new Error('Sealed assignment context mismatch.');
  }
  if (parsed.recipientId === parsed.giverId) {
    throw new Error('Invalid self-assignment inside sealed payload.');
  }

  return parsed;
}
