import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, type DocumentSnapshot, type Firestore } from 'firebase-admin/firestore';
import { getMessaging, type Messaging } from 'firebase-admin/messaging';
import {
  buildUpdatedLastSentSlots,
  evaluateDuePushesForUser,
  getIstClockSnapshot,
  TEST_PUSH_NUDGE,
  type NudgeCopy,
} from './nudgeBank.js';

interface VercelRequestLike extends IncomingMessage {
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface VercelResponseLike extends ServerResponse {
  status?: (code: number) => VercelResponseLike;
  json?: (payload: unknown) => void;
}

interface TokenEntry {
  docId: string;
  token: string;
}

const STALE_TOKEN_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
]);

function sendJson(res: VercelResponseLike, statusCode: number, payload: unknown): void {
  if (typeof res.status === 'function') {
    const statusRes = res.status(statusCode);
    if (typeof statusRes.json === 'function') {
      statusRes.json(payload);
      return;
    }
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function getQueryParam(req: VercelRequestLike, key: string): string {
  if (req.query && req.query[key] !== undefined) {
    const val = req.query[key];
    return Array.isArray(val) ? String(val[0] ?? '') : String(val);
  }
  try {
    const parsed = new URL(req.url || '/', 'http://localhost');
    return parsed.searchParams.get(key) ?? '';
  } catch {
    return '';
  }
}

function extractBearerToken(req: VercelRequestLike): string {
  const header = req.headers.authorization;
  const raw = Array.isArray(header) ? header[0] : header;
  if (!raw || typeof raw !== 'string') return '';
  const match = raw.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

function timingSafeMatch(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function getAdminApp(): App {
  if (getApps().length > 0) {
    return getApps()[0]!;
  }

  const rawServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!rawServiceAccount) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_KEY environment variable is not set.');
  }

  let parsed: {
    project_id?: string;
    client_email?: string;
    private_key?: string;
  };
  try {
    parsed = JSON.parse(rawServiceAccount);
  } catch {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_KEY is not valid JSON.');
  }

  if (typeof parsed.private_key === 'string') {
    parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
  }

  return initializeApp({
    credential: cert({
      projectId: parsed.project_id,
      clientEmail: parsed.client_email,
      privateKey: parsed.private_key,
    }),
  });
}

async function loadUserFcmTokens(db: Firestore, uid: string): Promise<TokenEntry[]> {
  const snap = await db.collection('users').doc(uid).collection('fcmTokens').get();
  const entries: TokenEntry[] = [];
  for (const d of snap.docs) {
    const token = d.data()?.token;
    if (typeof token === 'string' && token.trim().length > 0) {
      entries.push({ docId: d.id, token: token.trim() });
    }
  }
  return entries;
}

async function sendMulticastAndPruneStale(
  db: Firestore,
  messaging: Messaging,
  uid: string,
  tokens: TokenEntry[],
  nudge: NudgeCopy,
  tag: string
): Promise<{ successCount: number; prunedCount: number }> {
  if (tokens.length === 0) {
    return { successCount: 0, prunedCount: 0 };
  }

  const response = await messaging.sendEachForMulticast({
    tokens: tokens.map((t) => t.token),
    notification: {
      title: nudge.title,
      body: nudge.body,
    },
    data: {
      title: nudge.title,
      body: nudge.body,
      url: nudge.url,
      tag,
    },
    webpush: {
      headers: {
        Urgency: 'high',
        TTL: '3600',
      },
      fcmOptions: {
        link: nudge.url,
      },
    },
  });

  const staleDocIds: string[] = [];
  response.responses.forEach((item, index) => {
    if (!item.success) {
      const code = item.error?.code;
      if (code && STALE_TOKEN_CODES.has(code)) {
        staleDocIds.push(tokens[index].docId);
      }
    }
  });

  if (staleDocIds.length > 0) {
    await Promise.all(
      staleDocIds.map((docId) =>
        db
          .collection('users')
          .doc(uid)
          .collection('fcmTokens')
          .doc(docId)
          .delete()
          .catch(() => undefined)
      )
    );
  }

  return {
    successCount: response.successCount,
    prunedCount: staleDocIds.length,
  };
}

/**
 * Fetches all subscribed user profile snapshots where pushEnabled == true.
 * Uses collectionGroup('settings') first, falling back gracefully to listing users
 * if a Firestore collectionGroup single-field index is not yet enabled.
 */
async function loadPushSubscribedProfiles(
  db: Firestore
): Promise<Array<{ uid: string; snap: DocumentSnapshot }>> {
  try {
    const groupSnap = await db
      .collectionGroup('settings')
      .where('pushEnabled', '==', true)
      .get();

    const matched: Array<{ uid: string; snap: DocumentSnapshot }> = [];
    for (const d of groupSnap.docs) {
      if (d.id !== 'profile') continue;
      const uid = d.ref.parent.parent?.id;
      if (uid) {
        matched.push({ uid, snap: d });
      }
    }
    return matched;
  } catch {
    // Fallback without requiring any collectionGroup index
    const userRefs = await db.collection('users').listDocuments();
    if (userRefs.length === 0) return [];

    const profileRefs = userRefs.map((ref) => ref.collection('settings').doc('profile'));
    const profileSnaps = await db.getAll(...profileRefs);

    const matched: Array<{ uid: string; snap: DocumentSnapshot }> = [];
    profileSnaps.forEach((snap, idx) => {
      if (snap.exists && snap.data()?.pushEnabled === true) {
        matched.push({ uid: userRefs[idx].id, snap });
      }
    });
    return matched;
  }
}

export default async function handler(
  req: VercelRequestLike,
  res: VercelResponseLike
): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed.' });
    return;
  }

  const clock = getIstClockSnapshot(new Date());
  const bearerToken = extractBearerToken(req);
  const querySecret = getQueryParam(req, 'secret');
  const testUid = getQueryParam(req, 'testUid').trim();
  const cronSecret = String(process.env.CRON_SECRET || '').trim();

  const isCronAuthorized =
    Boolean(cronSecret) &&
    (timingSafeMatch(bearerToken, cronSecret) || timingSafeMatch(querySecret, cronSecret));

  let app: App;
  try {
    app = getAdminApp();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Firebase Admin configuration error.';
    sendJson(res, 500, { ok: false, error: msg });
    return;
  }

  const db = getFirestore(app);
  const messaging = getMessaging(app);

  // ================================================================
  // MODE 1: REAL PUSH TEST (?testUid=<uid> authenticated via Firebase ID Token)
  // ================================================================
  if (testUid) {
    let authorizedForTest = isCronAuthorized;

    if (!authorizedForTest) {
      if (!bearerToken) {
        sendJson(res, 401, { ok: false, error: 'Unauthorized: missing Firebase ID token.' });
        return;
      }
      try {
        const decoded = await getAuth(app).verifyIdToken(bearerToken);
        if (decoded.uid === testUid) {
          authorizedForTest = true;
        }
      } catch {
        authorizedForTest = false;
      }
    }

    if (!authorizedForTest) {
      sendJson(res, 401, { ok: false, error: 'Unauthorized test push request.' });
      return;
    }

    try {
      const tokens = await loadUserFcmTokens(db, testUid);
      if (tokens.length === 0) {
        sendJson(res, 400, {
          ok: false,
          error: 'No push-enabled device found. Turn on Background Notifications first.',
        });
        return;
      }

      const { successCount, prunedCount } = await sendMulticastAndPruneStale(
        db,
        messaging,
        testUid,
        tokens,
        TEST_PUSH_NUDGE,
        'framelog-test-push'
      );

      if (successCount === 0) {
        sendJson(res, 400, {
          ok: false,
          error: 'Device push token expired. Toggle Background Notifications off and back on.',
          prunedTokens: prunedCount,
        });
        return;
      }

      sendJson(res, 200, {
        ok: true,
        mode: 'test',
        timeIST: clock.timeLabelIST,
        usersChecked: 1,
        notificationsSent: successCount,
        prunedTokens: prunedCount,
      });
      return;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to deliver test push.';
      sendJson(res, 500, { ok: false, error: message });
      return;
    }
  }

  // ================================================================
  // MODE 2: SCHEDULED CRON RUN (Protected by CRON_SECRET)
  // ================================================================
  if (!isCronAuthorized) {
    sendJson(res, 401, { ok: false, error: 'Unauthorized: invalid or missing CRON_SECRET.' });
    return;
  }

  try {
    const subscribedProfiles = await loadPushSubscribedProfiles(db);
    let notificationsSent = 0;
    let prunedTokens = 0;

    for (const { uid, snap } of subscribedProfiles) {
      const profile = snap.data() || {};
      const reminderEnabled = Boolean(profile.reminderEnabled);
      const reminderTime =
        typeof profile.reminderTime === 'string' && /^\d{2}:\d{2}$/.test(profile.reminderTime)
          ? profile.reminderTime
          : '18:00';
      const funNudgesEnabled =
        typeof profile.funNudgesEnabled === 'boolean' ? profile.funNudgesEnabled : true;
      const funNudgeCount: 4 | 5 = profile.funNudgeCount === 5 ? 5 : 4;

      if (!reminderEnabled && !funNudgesEnabled) {
        continue;
      }

      const rawLastSent = profile.lastSentSlots as Record<string, unknown> | undefined;
      const sentSlotsToday = Array.isArray(rawLastSent?.[clock.todayIST])
        ? (rawLastSent[clock.todayIST] as unknown[]).filter(
            (s): s is string => typeof s === 'string'
          )
        : [];

      const tokens = await loadUserFcmTokens(db, uid);
      if (tokens.length === 0) {
        continue;
      }

      // Check whether the user has at least 1 work log recorded for today (IST)
      const todayLogSnap = await db
        .collection('users')
        .doc(uid)
        .collection('workLogs')
        .where('date', '==', clock.todayIST)
        .limit(1)
        .get();
      const hasLoggedToday = !todayLogSnap.empty;

      const dueJobs = evaluateDuePushesForUser(
        {
          uid,
          reminderEnabled,
          reminderTime,
          funNudgesEnabled,
          funNudgeCount,
          hasLoggedToday,
          sentSlotsToday,
        },
        clock,
        30
      );

      if (dueJobs.length === 0) {
        continue;
      }

      const completedSlotIds: string[] = [];
      for (const job of dueJobs) {
        const result = await sendMulticastAndPruneStale(
          db,
          messaging,
          uid,
          tokens,
          job.nudge,
          job.tag
        );
        prunedTokens += result.prunedCount;
        if (result.successCount > 0) {
          notificationsSent += result.successCount;
          completedSlotIds.push(job.slotId);
        }
      }

      if (completedSlotIds.length > 0) {
        const updatedLastSentSlots = buildUpdatedLastSentSlots(
          profile.lastSentSlots,
          clock.todayIST,
          completedSlotIds
        );
        await snap.ref.set(
          {
            lastSentSlots: updatedLastSentSlots,
          },
          { merge: true }
        );
      }
    }

    sendJson(res, 200, {
      ok: true,
      timeIST: clock.timeLabelIST,
      dateIST: clock.todayIST,
      usersChecked: subscribedProfiles.length,
      notificationsSent,
      prunedTokens,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Push dispatch failed.';
    sendJson(res, 500, { ok: false, error: message });
  }
}
