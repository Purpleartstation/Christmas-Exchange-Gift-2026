import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DEFAULT_EVENT_ID,
  GIFT_BUDGET_PHP,
  normalizeAnonymousName,
  normalizeName,
  sanitizeOptionalImageUrl,
  sanitizeWishlist,
  type AdminUnsealedAssignment,
  type AssignmentRecord,
  type EventStatus,
  type ExchangeEvent,
  type ParticipantRegistrationStatus,
  type ParticipantRecord,
  type PublicRosterEntry,
  type RegistrationStatus,
  type SpinMode,
  type UserProfile,
} from '../types/exchange';

export async function ensureAdminUserProfile(
  uid: string,
  fullName: string,
  email: string
): Promise<UserProfile> {
  const path = `users/${uid}`;
  const cleanName = normalizeName(fullName) || 'Event Organizer';
  const payload = {
    uid,
    fullName: cleanName,
    email: email.trim().toLowerCase(),
    role: 'admin' as const,
    status: 'active' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid), payload);
    return {
      uid,
      fullName: cleanName,
      email: payload.email,
      role: 'admin',
      status: 'active',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function initializeDefaultEvent(adminUid: string): Promise<void> {
  const path = `events/${DEFAULT_EVENT_ID}`;
  try {
    const existingSnap = await getDoc(doc(db, 'events', DEFAULT_EVENT_ID));
    if (existingSnap.exists()) return;

    await setDoc(doc(db, 'events', DEFAULT_EVENT_ID), {
      eventId: DEFAULT_EVENT_ID,
      eventName: 'Kris Kringle Exchange 2026',
      giftBudget: GIFT_BUDGET_PHP,
      registrationStatus: 'open',
      eventStatus: 'Registration Open',
      spinDate: '',
      spinTime: '',
      spinMode: 'turn_queue',
      turnOrder: [],
      currentTurnIndex: 0,
      participantCount: 0,
      isPaused: false,
      drawLocked: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: adminUid,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

async function assertAnonymousNameAvailable(
  eventId: string,
  uid: string,
  anonymousName: string
): Promise<void> {
  const target = anonymousName.trim().toLowerCase();
  const snap = await getDocs(
    query(collection(db, 'roster'), where('registrationStatus', '==', 'approved'), limit(200))
  );
  const taken = snap.docs.some((d) => {
    const data = d.data() as Partial<PublicRosterEntry>;
    return (
      data.eventId === eventId &&
      data.ownerUid !== uid &&
      typeof data.displayName === 'string' &&
      data.displayName.trim().toLowerCase() === target
    );
  });
  if (taken) {
    throw new Error(
      `The anonymous name "${anonymousName}" is already taken. Please choose a unique codename.`
    );
  }
}

export async function uploadWishlistImage(blob: Blob): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in before uploading a wishlist photo.');
  const idToken = await user.getIdToken();
  const contentType =
    blob.type && ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(blob.type)
      ? blob.type
      : 'image/jpeg';

  const resp = await fetch('/api/uploads/wishlist-image', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': contentType,
    },
    body: blob,
  });

  const data = (await resp.json()) as { error?: string; imageUrl?: string };
  if (!resp.ok || !data.imageUrl) {
    throw new Error(data.error || 'Failed to upload wishlist image.');
  }
  return data.imageUrl;
}

export async function registerParticipantRecords(params: {
  uid: string;
  fullName: string;
  anonymousName: string;
  email: string;
  wishlist: string[];
  wishlistImageUrl?: string | null;
  createUserDoc: boolean;
  isBootstrappedAdmin: boolean;
}): Promise<void> {
  const eventId = DEFAULT_EVENT_ID;
  const cleanName = normalizeName(params.fullName);
  const cleanAnon = normalizeAnonymousName(params.anonymousName);
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanWishlist = sanitizeWishlist(params.wishlist);
  const cleanImageUrl = sanitizeOptionalImageUrl(params.wishlistImageUrl);

  if (cleanName.length < 2) {
    throw new Error('Full Name must be at least 2 characters.');
  }
  if (cleanAnon.length < 2) {
    throw new Error('Anonymous Name must be at least 2 characters.');
  }
  if (cleanWishlist.length < 1) {
    throw new Error('Please add at least one wishlist item.');
  }

  const eventRef = doc(db, 'events', eventId);
  const eventSnap = await getDoc(eventRef);

  if (eventSnap.exists()) {
    const eventData = eventSnap.data() as ExchangeEvent;
    if (eventData.registrationStatus !== 'open' || eventData.drawLocked) {
      throw new Error('Registration is currently closed for this Christmas exchange.');
    }
  }

  const participantId = `${eventId}_${params.uid}`;
  const partRef = doc(db, 'participants', participantId);
  const existingPart = await getDoc(partRef);
  if (existingPart.exists()) {
    throw new Error('You are already registered for this Christmas exchange event.');
  }

  await assertAnonymousNameAvailable(eventId, params.uid, cleanAnon);

  const batch = writeBatch(db);

  if (!eventSnap.exists()) {
    batch.set(eventRef, {
      eventId,
      eventName: 'Kris Kringle Exchange 2026',
      giftBudget: GIFT_BUDGET_PHP,
      registrationStatus: 'open',
      eventStatus: 'Registration Open',
      spinDate: '',
      spinTime: '',
      spinMode: 'turn_queue',
      turnOrder: [],
      currentTurnIndex: 0,
      participantCount: 1,
      isPaused: false,
      drawLocked: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: params.uid,
    });
  } else {
    batch.update(eventRef, {
      participantCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  }

  if (params.createUserDoc) {
    batch.set(doc(db, 'users', params.uid), {
      uid: params.uid,
      fullName: cleanName,
      email: cleanEmail,
      role: params.isBootstrappedAdmin ? 'admin' : 'participant',
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(partRef, {
    participantId,
    eventId,
    userId: params.uid,
    fullName: cleanName,
    anonymousName: cleanAnon,
    email: cleanEmail,
    wishlist: cleanWishlist,
    wishlistImageUrl: cleanImageUrl,
    registrationStatus: 'approved',
    spinStatus: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'roster', participantId), {
    eventId,
    ownerUid: params.uid,
    displayName: cleanAnon,
    registrationStatus: 'approved',
    spinStatus: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `participants/${participantId}`);
  }
}

export async function updateMyWishlist(
  eventId: string,
  uid: string,
  fullName: string,
  anonymousName: string,
  wishlist: string[],
  wishlistImageUrl?: string | null
): Promise<void> {
  const cleanName = normalizeName(fullName);
  const cleanAnon = normalizeAnonymousName(anonymousName);
  const cleanWishlist = sanitizeWishlist(wishlist);
  const cleanImageUrl = sanitizeOptionalImageUrl(wishlistImageUrl);
  if (cleanName.length < 2) {
    throw new Error('Full Name must be at least 2 characters.');
  }
  if (cleanAnon.length < 2) {
    throw new Error('Anonymous Name must be at least 2 characters.');
  }
  if (cleanWishlist.length < 1) {
    throw new Error('Please keep at least one wishlist item.');
  }

  await assertAnonymousNameAvailable(eventId, uid, cleanAnon);

  const participantId = `${eventId}_${uid}`;
  const batch = writeBatch(db);
  batch.update(doc(db, 'participants', participantId), {
    fullName: cleanName,
    anonymousName: cleanAnon,
    wishlist: cleanWishlist,
    wishlistImageUrl: cleanImageUrl,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'roster', participantId), {
    displayName: cleanAnon,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `participants/${participantId}`);
  }
}

export function subscribeEvent(
  eventId: string,
  onData: (event: ExchangeEvent | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `events/${eventId}`;
  return onSnapshot(
    doc(db, 'events', eventId),
    (snap) => {
      onData(snap.exists() ? (snap.data() as ExchangeEvent) : null);
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.GET, path);
    }
  );
}

export function subscribeMyParticipant(
  eventId: string,
  uid: string,
  onData: (participant: ParticipantRecord | null) => void
): Unsubscribe {
  const participantId = `${eventId}_${uid}`;
  const path = `participants/${participantId}`;
  return onSnapshot(
    doc(db, 'participants', participantId),
    (snap) => {
      onData(snap.exists() ? (snap.data() as ParticipantRecord) : null);
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, path);
    }
  );
}

export function subscribeMyAssignment(
  eventId: string,
  uid: string,
  onData: (assignment: AssignmentRecord | null) => void
): Unsubscribe {
  const assignmentId = `${eventId}_${uid}`;
  const path = `assignments/${assignmentId}`;
  return onSnapshot(
    doc(db, 'assignments', assignmentId),
    (snap) => {
      onData(snap.exists() ? (snap.data() as AssignmentRecord) : null);
    },
    (err) => {
      // Before draw starts, assignment doc may not exist; permission error shouldn't happen since giverId check or missing doc
      if (err.code === 'permission-denied') {
        onData(null);
        return;
      }
      handleFirestoreError(err, OperationType.GET, path);
    }
  );
}

export function subscribeRoster(
  eventId: string,
  onData: (entries: PublicRosterEntry[]) => void
): Unsubscribe {
  const path = 'roster';
  const q = query(
    collection(db, 'roster'),
    where('registrationStatus', '==', 'approved'),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({
          participantId: d.id,
          ...(d.data() as Omit<PublicRosterEntry, 'participantId'>),
        }))
        .filter((item) => item.eventId === eventId);
      onData(items);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export function subscribeAdminParticipants(
  eventId: string,
  onData: (participants: ParticipantRecord[]) => void
): Unsubscribe {
  const path = 'participants';
  const q = query(collection(db, 'participants'), where('eventId', '==', eventId), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as ParticipantRecord);
      onData(items);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export async function adminUpdateEventSettings(
  eventId: string,
  updates: {
    eventName: string;
    spinDate: string;
    spinTime: string;
    registrationStatus: RegistrationStatus;
    eventStatus: EventStatus;
    spinMode: SpinMode;
  }
): Promise<void> {
  const path = `events/${eventId}`;
  try {
    await updateDoc(doc(db, 'events', eventId), {
      eventName: normalizeName(updates.eventName),
      spinDate: updates.spinDate.trim(),
      spinTime: updates.spinTime.trim(),
      registrationStatus: updates.registrationStatus,
      eventStatus: updates.eventStatus,
      spinMode: updates.spinMode,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminSetParticipantStatus(
  eventId: string,
  participant: ParticipantRecord,
  newStatus: ParticipantRegistrationStatus
): Promise<void> {
  if (participant.registrationStatus === newStatus) return;
  const participantId = participant.participantId;
  const delta = newStatus === 'approved' ? 1 : -1;

  const batch = writeBatch(db);
  batch.update(doc(db, 'participants', participantId), {
    registrationStatus: newStatus,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'roster', participantId), {
    registrationStatus: newStatus,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'events', eventId), {
    participantCount: increment(delta),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `participants/${participantId}`);
  }
}

export async function adminRemoveParticipant(
  eventId: string,
  participant: ParticipantRecord
): Promise<void> {
  const participantId = participant.participantId;
  const batch = writeBatch(db);
  batch.delete(doc(db, 'participants', participantId));
  batch.delete(doc(db, 'roster', participantId));
  if (participant.registrationStatus === 'approved') {
    batch.update(doc(db, 'events', eventId), {
      participantCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `participants/${participantId}`);
  }
}

export async function adminGenerateAndStartDraw(eventId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required.');
  const idToken = await user.getIdToken();

  const resp = await fetch('/api/assignments/generate', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ eventId }),
  });

  const data = (await resp.json()) as {
    error?: string;
    turnOrder?: string[];
    sealedAssignments?: Array<{
      assignmentId: string;
      eventId: string;
      giverId: string;
      giverName: string;
      sealedPayload: string;
    }>;
  };

  if (!resp.ok || !data.sealedAssignments || !data.turnOrder) {
    throw new Error(data.error || 'Failed to generate random assignments on the server.');
  }

  const batch = writeBatch(db);
  for (const item of data.sealedAssignments) {
    batch.set(doc(db, 'assignments', item.assignmentId), {
      assignmentId: item.assignmentId,
      eventId: item.eventId,
      giverId: item.giverId,
      giverName: item.giverName,
      recipientId: null,
      recipientName: null,
      recipientWishlist: null,
      recipientWishlistImageUrl: null,
      sealedPayload: item.sealedPayload,
      spinStatus: 'pending',
      spinCompletedAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch.update(doc(db, 'events', eventId), {
    eventStatus: 'Spin in Progress',
    registrationStatus: 'closed',
    drawLocked: true,
    isPaused: false,
    turnOrder: data.turnOrder,
    currentTurnIndex: 0,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `events/${eventId}`);
  }
}

export async function adminTogglePause(eventId: string, isPaused: boolean): Promise<void> {
  const path = `events/${eventId}`;
  try {
    await updateDoc(doc(db, 'events', eventId), {
      isPaused,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminAdvanceTurn(eventId: string, nextTurnIndex: number): Promise<void> {
  const path = `events/${eventId}`;
  try {
    await updateDoc(doc(db, 'events', eventId), {
      currentTurnIndex: nextTurnIndex,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminCompleteEvent(eventId: string): Promise<void> {
  const path = `events/${eventId}`;
  try {
    await updateDoc(doc(db, 'events', eventId), {
      eventStatus: 'Completed',
      isPaused: false,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export interface SpinResultPayload {
  assignmentId: string;
  recipientId: string;
  recipientName: string;
  recipientWishlist: string[];
  recipientWishlistImageUrl?: string | null;
  alreadyCompleted?: boolean;
}

export async function executeSpinAndCommit(
  eventId: string,
  giverId: string
): Promise<SpinResultPayload> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please log in to spin the wheel.');
  const idToken = await user.getIdToken();

  const resp = await fetch('/api/spin/execute', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ eventId, giverId }),
  });

  const data = (await resp.json()) as {
    error?: string;
    alreadyCompleted?: boolean;
    assignmentId?: string;
    recipientId?: string;
    recipientName?: string;
    recipientWishlist?: string[];
    recipientWishlistImageUrl?: string | null;
    shouldAdvanceTurn?: boolean;
    nextTurnIndex?: number;
  };

  if (resp.status === 409 && data.alreadyCompleted && data.recipientName) {
    return {
      assignmentId: `${eventId}_${giverId}`,
      recipientId: data.recipientId || '',
      recipientName: data.recipientName,
      recipientWishlist: data.recipientWishlist || [],
      recipientWishlistImageUrl: data.recipientWishlistImageUrl ?? null,
      alreadyCompleted: true,
    };
  }

  if (!resp.ok || !data.recipientId || !data.recipientName || !data.assignmentId) {
    throw new Error(data.error || 'Could not execute spin right now.');
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'assignments', data.assignmentId), {
    recipientId: data.recipientId,
    recipientName: data.recipientName,
    recipientWishlist: data.recipientWishlist ?? [],
    recipientWishlistImageUrl: data.recipientWishlistImageUrl ?? null,
    spinStatus: 'completed',
    spinCompletedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'participants', data.assignmentId), {
    spinStatus: 'completed',
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'roster', data.assignmentId), {
    spinStatus: 'completed',
    updatedAt: serverTimestamp(),
  });
  if (data.shouldAdvanceTurn && typeof data.nextTurnIndex === 'number') {
    batch.update(doc(db, 'events', eventId), {
      currentTurnIndex: data.nextTurnIndex,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `assignments/${data.assignmentId}`);
  }

  return {
    assignmentId: data.assignmentId,
    recipientId: data.recipientId,
    recipientName: data.recipientName,
    recipientWishlist: data.recipientWishlist ?? [],
    recipientWishlistImageUrl: data.recipientWishlistImageUrl ?? null,
  };
}

export async function adminFetchUnsealedAssignments(
  eventId: string
): Promise<AdminUnsealedAssignment[]> {
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required.');
  const idToken = await user.getIdToken();

  const resp = await fetch('/api/admin/unseal-all', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ eventId }),
  });

  const data = (await resp.json()) as {
    error?: string;
    assignments?: AdminUnsealedAssignment[];
  };
  if (!resp.ok || !data.assignments) {
    throw new Error(data.error || 'Failed to load assignment records.');
  }
  return data.assignments;
}

export interface AdminAccountRecord {
  uid: string;
  email: string;
}

export function subscribeAdminRecords(
  onData: (admins: AdminAccountRecord[]) => void
): Unsubscribe {
  const path = 'admins';
  const q = query(collection(db, 'admins'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          uid: d.id,
          email: String(d.data().email ?? ''),
        }))
      );
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export async function adminGrantAdminRole(targetUid: string, email: string): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'admins', targetUid), {
    uid: targetUid,
    email: email.trim().toLowerCase(),
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', targetUid), {
    role: 'admin',
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `admins/${targetUid}`);
  }
}

export async function adminRevokeAdminRole(targetUid: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'admins', targetUid));
  batch.update(doc(db, 'users', targetUid), {
    role: 'participant',
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `admins/${targetUid}`);
  }
}

