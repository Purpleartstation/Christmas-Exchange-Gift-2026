import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import {
  cryptoShuffle,
  generateDerangement,
  sealAssignment,
  unsealAssignment,
  type EligibleParticipant,
} from './server/assignmentEngine.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BOOTSTRAPPED_ADMIN_EMAIL = 'purpleartstation@gmail.com';

interface FirebaseClientConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig(): FirebaseClientConfig {
  const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf8');
  return JSON.parse(raw) as FirebaseClientConfig;
}

const firebaseConfig = loadFirebaseConfig();
const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
const firestoreBaseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
  firebaseConfig.projectId
)}/databases/${encodeURIComponent(databaseId)}/documents`;

interface AuthenticatedRequest extends Request {
  authUser?: {
    uid: string;
    email: string;
    emailVerified: boolean;
    idToken: string;
  };
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.authUser = {
      uid: decoded.uid,
      email: decoded.email ?? '',
      emailVerified: decoded.email_verified === true,
      idToken: token,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

type FirestoreValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { nullValue: null }
  | { timestampValue: string }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

function decodeFirestoreValue(val: FirestoreValue | undefined): unknown {
  if (!val) return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return val.doubleValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('nullValue' in val) return null;
  if ('timestampValue' in val) return val.timestampValue;
  if ('arrayValue' in val) {
    return (val.arrayValue.values ?? []).map((item) => decodeFirestoreValue(item));
  }
  if ('mapValue' in val) {
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields ?? {})) {
      result[k] = decodeFirestoreValue(v);
    }
    return result;
  }
  return undefined;
}

function decodeFirestoreDocument(doc: {
  name?: string;
  fields?: Record<string, FirestoreValue>;
}): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(doc.fields ?? {})) {
    out[k] = decodeFirestoreValue(v);
  }
  return out;
}

async function fetchFirestoreDocAsUser(
  docPath: string,
  idToken: string
): Promise<Record<string, unknown> | null> {
  const url = `${firestoreBaseUrl}/${docPath}`;
  const resp = await fetch(url, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (resp.status === 404) return null;
  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`Firestore read failed (${resp.status}): ${text}`);
  }
  const json = (await resp.json()) as { fields?: Record<string, FirestoreValue> };
  return decodeFirestoreDocument(json);
}

async function runFirestoreQueryAsUser(
  collectionId: string,
  fieldPath: string,
  equalValue: string,
  idToken: string
): Promise<Record<string, unknown>[]> {
  const resp = await fetch(`${firestoreBaseUrl}:runQuery`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId }],
        where: {
          fieldFilter: {
            field: { fieldPath },
            op: 'EQUAL',
            value: { stringValue: equalValue },
          },
        },
        limit: 200,
      },
    }),
  });
  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`Firestore query failed (${resp.status}): ${text}`);
  }
  const rows = (await resp.json()) as Array<{
    document?: { name?: string; fields?: Record<string, FirestoreValue> };
  }>;
  return rows
    .filter((row) => row.document)
    .map((row) => decodeFirestoreDocument(row.document!));
}

async function isCallerAdmin(authUser: NonNullable<AuthenticatedRequest['authUser']>): Promise<boolean> {
  if (authUser.email === BOOTSTRAPPED_ADMIN_EMAIL && authUser.emailVerified) {
    return true;
  }
  try {
    const adminDoc = await fetchFirestoreDocAsUser(`admins/${authUser.uid}`, authUser.idToken);
    return adminDoc !== null;
  } catch {
    return false;
  }
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{2,128}$/;
const WISHLIST_UPLOAD_DIR = path.resolve(__dirname, 'uploads', 'wishlist');
const SAFE_UPLOAD_FILENAME_REGEX = /^[0-9a-f-]{36}\.(jpg|png|webp|gif)$/;

function detectVerifiedImageType(buf: Buffer): { ext: 'jpg' | 'png' | 'webp' | 'gif'; mime: string } | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  const gifSig = buf.subarray(0, 6).toString('ascii');
  if (gifSig === 'GIF87a' || gifSig === 'GIF89a') {
    return { ext: 'gif', mime: 'image/gif' };
  }
  return null;
}

async function createServer() {
  fs.mkdirSync(WISHLIST_UPLOAD_DIR, { recursive: true });
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post(
    '/api/uploads/wishlist-image',
    requireFirebaseAuth,
    express.raw({
      type: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
      limit: '2mb',
    }),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const body = req.body;
        if (!Buffer.isBuffer(body) || body.length === 0) {
          res.status(400).json({ error: 'Please select a valid image file (JPG, PNG, WebP, or GIF).' });
          return;
        }
        const detected = detectVerifiedImageType(body);
        if (!detected) {
          res.status(400).json({ error: 'Unsupported or invalid image format. Use JPG, PNG, WebP, or GIF.' });
          return;
        }
        const fileName = `${crypto.randomUUID()}.${detected.ext}`;
        const destPath = path.join(WISHLIST_UPLOAD_DIR, fileName);
        await fs.promises.writeFile(destPath, body);
        res.json({ imageUrl: `/api/uploads/wishlist/${fileName}` });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to upload image.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.get('/api/uploads/wishlist/:fileName', (req: Request, res: Response) => {
    const fileName = String(req.params.fileName || '');
    if (!SAFE_UPLOAD_FILENAME_REGEX.test(fileName)) {
      res.status(404).end();
      return;
    }
    const filePath = path.join(WISHLIST_UPLOAD_DIR, fileName);
    if (!fs.existsSync(filePath)) {
      res.status(404).end();
      return;
    }
    const ext = fileName.split('.').pop();
    const mime =
      ext === 'png'
        ? 'image/png'
        : ext === 'webp'
          ? 'image/webp'
          : ext === 'gif'
            ? 'image/gif'
            : 'image/jpeg';
    res.setHeader('Content-Type', mime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(filePath);
  });

  /**
   * Generates a server-side random derangement and AES-256-GCM sealed assignment envelopes
   * for all approved participants in the specified event. Admin-only.
   */
  app.post('/api/assignments/generate', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    try {
      const admin = await isCallerAdmin(authUser);
      if (!admin) {
        res.status(403).json({ error: 'Only administrators can generate gift assignments.' });
        return;
      }

      const eventId = typeof req.body?.eventId === 'string' ? req.body.eventId.trim() : '';
      if (!VALID_ID_REGEX.test(eventId)) {
        res.status(400).json({ error: 'Invalid event ID.' });
        return;
      }

      const eventDoc = await fetchFirestoreDocAsUser(`events/${eventId}`, authUser.idToken);
      if (!eventDoc) {
        res.status(404).json({ error: 'Event not found.' });
        return;
      }
      if (eventDoc.drawLocked === true || eventDoc.eventStatus === 'Spin in Progress' || eventDoc.eventStatus === 'Completed') {
        res.status(409).json({ error: 'Assignments are locked because the draw has already started.' });
        return;
      }

      const participantDocs = await runFirestoreQueryAsUser(
        'participants',
        'eventId',
        eventId,
        authUser.idToken
      );

      const eligible: EligibleParticipant[] = participantDocs
        .filter((p) => p.registrationStatus === 'approved')
        .map((p) => {
          const fullName = String(p.fullName ?? '').trim();
          const anon = String(p.anonymousName ?? '').trim() || fullName;
          const imgUrl = typeof p.wishlistImageUrl === 'string' && p.wishlistImageUrl.trim().length > 0
            ? p.wishlistImageUrl.trim()
            : null;
          return {
            userId: String(p.userId ?? ''),
            fullName,
            anonymousName: anon,
            wishlist: Array.isArray(p.wishlist) ? p.wishlist.map((w) => String(w)) : [],
            wishlistImageUrl: imgUrl,
          };
        })
        .filter((p) => p.userId.length > 0 && p.fullName.length > 0);

      if (eligible.length < 2) {
        res.status(400).json({
          error: 'At least 2 approved participants are required before starting the draw.',
        });
        return;
      }

      const pairs = generateDerangement(eligible);
      const turnOrder = cryptoShuffle(eligible.map((p) => p.userId));

      const sealedAssignments = pairs.map(({ giver, recipient }) => {
        const sealedPayload = sealAssignment({
          eventId,
          giverId: giver.userId,
          giverName: giver.fullName,
          recipientId: recipient.userId,
          recipientName: recipient.fullName,
          recipientAnonymousName: recipient.anonymousName || recipient.fullName,
          recipientWishlist: recipient.wishlist.length > 0 ? recipient.wishlist : ['Surprise gift (max ₱200)'],
          recipientWishlistImageUrl: recipient.wishlistImageUrl || null,
        });
        return {
          assignmentId: `${eventId}_${giver.userId}`,
          eventId,
          giverId: giver.userId,
          giverName: giver.fullName,
          sealedPayload,
        };
      });

      res.json({
        eventId,
        participantCount: eligible.length,
        turnOrder,
        sealedAssignments,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to generate assignments.';
      res.status(500).json({ error: message });
    }
  });

  /**
   * Unseals a single participant's predetermined recipient when they spin the wheel.
   * Enforces active event state, unpaused state, turn rules, and pending spin status.
   */
  app.post('/api/spin/execute', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    try {
      const eventId = typeof req.body?.eventId === 'string' ? req.body.eventId.trim() : '';
      const giverId = typeof req.body?.giverId === 'string' ? req.body.giverId.trim() : authUser.uid;

      if (!VALID_ID_REGEX.test(eventId) || !VALID_ID_REGEX.test(giverId)) {
        res.status(400).json({ error: 'Invalid event or participant identifier.' });
        return;
      }

      const admin = await isCallerAdmin(authUser);
      if (giverId !== authUser.uid && !admin) {
        res.status(403).json({ error: 'You are not allowed to spin for another participant.' });
        return;
      }

      const eventDoc = await fetchFirestoreDocAsUser(`events/${eventId}`, authUser.idToken);
      if (!eventDoc) {
        res.status(404).json({ error: 'Event not found.' });
        return;
      }

      if (eventDoc.eventStatus !== 'Spin in Progress') {
        res.status(409).json({ error: 'The Spin the Wheel event has not started yet.' });
        return;
      }
      if (eventDoc.isPaused === true) {
        res.status(409).json({ error: 'The Spin the Wheel event is currently paused by the organizer.' });
        return;
      }

      const turnOrder = Array.isArray(eventDoc.turnOrder)
        ? eventDoc.turnOrder.map((id) => String(id))
        : [];
      const currentTurnIndex = typeof eventDoc.currentTurnIndex === 'number' ? eventDoc.currentTurnIndex : 0;

      if (!admin && eventDoc.spinMode === 'turn_queue') {
        const expectedUid = turnOrder[currentTurnIndex];
        if (expectedUid !== authUser.uid) {
          res.status(409).json({ error: 'Please wait for your turn in the live queue.' });
          return;
        }
      }

      const assignmentId = `${eventId}_${giverId}`;
      const assignmentDoc = await fetchFirestoreDocAsUser(`assignments/${assignmentId}`, authUser.idToken);
      if (!assignmentDoc) {
        res.status(404).json({ error: 'Assignment envelope not found for this participant.' });
        return;
      }

      if (assignmentDoc.spinStatus === 'completed') {
        res.status(409).json({
          error: 'Spin already completed for this participant.',
          alreadyCompleted: true,
          recipientId: assignmentDoc.recipientId,
          recipientName: assignmentDoc.recipientName,
          recipientWishlist: assignmentDoc.recipientWishlist,
          recipientWishlistImageUrl: assignmentDoc.recipientWishlistImageUrl ?? null,
        });
        return;
      }

      const sealedPayload = typeof assignmentDoc.sealedPayload === 'string' ? assignmentDoc.sealedPayload : '';
      if (!sealedPayload) {
        res.status(500).json({ error: 'Missing sealed assignment payload.' });
        return;
      }

      const unsealed = unsealAssignment(sealedPayload, eventId, giverId);
      const revealedCodename = unsealed.recipientAnonymousName || unsealed.recipientName;

      res.json({
        assignmentId,
        eventId,
        giverId,
        recipientId: unsealed.recipientId,
        recipientName: revealedCodename,
        recipientWishlist: unsealed.recipientWishlist,
        recipientWishlistImageUrl: unsealed.recipientWishlistImageUrl || null,
        shouldAdvanceTurn: turnOrder[currentTurnIndex] === giverId,
        nextTurnIndex: currentTurnIndex + 1,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to execute spin.';
      res.status(500).json({ error: message });
    }
  });

  /**
   * Unseals all assignments for the Admin Assignment Management table and CSV export.
   */
  app.post('/api/admin/unseal-all', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    const authUser = req.authUser!;
    try {
      const admin = await isCallerAdmin(authUser);
      if (!admin) {
        res.status(403).json({ error: 'Administrator access required.' });
        return;
      }

      const eventId = typeof req.body?.eventId === 'string' ? req.body.eventId.trim() : '';
      if (!VALID_ID_REGEX.test(eventId)) {
        res.status(400).json({ error: 'Invalid event ID.' });
        return;
      }

      const assignmentDocs = await runFirestoreQueryAsUser(
        'assignments',
        'eventId',
        eventId,
        authUser.idToken
      );

      const results = assignmentDocs.map((doc) => {
        const giverId = String(doc.giverId ?? '');
        const sealedPayload = typeof doc.sealedPayload === 'string' ? doc.sealedPayload : '';
        try {
          const unsealed = unsealAssignment(sealedPayload, eventId, giverId);
          return {
            assignmentId: String(doc.assignmentId ?? ''),
            eventId,
            giverId,
            giverName: String(doc.giverName ?? unsealed.giverName),
            recipientId: unsealed.recipientId,
            recipientName: unsealed.recipientAnonymousName || unsealed.recipientName,
            recipientRealName: unsealed.recipientName,
            recipientWishlist: unsealed.recipientWishlist,
            recipientWishlistImageUrl: unsealed.recipientWishlistImageUrl || null,
            spinStatus: String(doc.spinStatus ?? 'pending'),
            spinCompletedAt: doc.spinCompletedAt ?? null,
          };
        } catch {
          return {
            assignmentId: String(doc.assignmentId ?? ''),
            eventId,
            giverId,
            giverName: String(doc.giverName ?? ''),
            recipientId: doc.recipientId ? String(doc.recipientId) : null,
            recipientName: doc.recipientName ? String(doc.recipientName) : '(Sealed with prior key)',
            recipientRealName: null,
            recipientWishlist: Array.isArray(doc.recipientWishlist)
              ? doc.recipientWishlist.map((w) => String(w))
              : [],
            recipientWishlistImageUrl:
              typeof doc.recipientWishlistImageUrl === 'string'
                ? doc.recipientWishlistImageUrl
                : null,
            spinStatus: String(doc.spinStatus ?? 'pending'),
            spinCompletedAt: doc.spinCompletedAt ?? null,
          };
        }
      });

      res.json({ assignments: results });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load admin assignments.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Kris Kringle Wheel server listening on http://0.0.0.0:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
