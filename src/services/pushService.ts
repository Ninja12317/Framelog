import { deleteDoc, doc, setDoc } from 'firebase/firestore';
import { deleteToken, getToken, onMessage, type MessagePayload } from 'firebase/messaging';
import type { User } from 'firebase/auth';
import { db, getFirebaseMessaging } from '../lib/firebase';
import { firestoreService } from './firestoreService';

const DEVICE_TOKEN_HASH_KEY = 'framelog_fcm_token_hash';

export interface ForegroundPushMessage {
  title: string;
  body: string;
  url: string;
  tag: string;
}

export interface PushEnableResult {
  ok: boolean;
  token?: string;
  tokenHash?: string;
  reason?: 'unsupported' | 'denied' | 'missing_vapid' | 'sw_error' | 'token_error';
  message: string;
}

export interface RealTestPushResult {
  ok: boolean;
  notificationsSent?: number;
  message: string;
}

function getVapidKey(): string {
  return String(import.meta.env.VITE_FIREBASE_VAPID_KEY || '').trim();
}

export function isPushConfigReady(): boolean {
  return getVapidKey().length > 0;
}

function readStoredTokenHash(): string | null {
  try {
    return window.localStorage.getItem(DEVICE_TOKEN_HASH_KEY);
  } catch {
    return null;
  }
}

function writeStoredTokenHash(hash: string | null): void {
  try {
    if (hash) {
      window.localStorage.setItem(DEVICE_TOKEN_HASH_KEY, hash);
    } else {
      window.localStorage.removeItem(DEVICE_TOKEN_HASH_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Generates a compact, URL- and Firestore-safe deterministic hash for an FCM token.
 */
export async function hashFcmToken(token: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    try {
      const encoded = new TextEncoder().encode(token);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
        .slice(0, 32);
    } catch {
      // Fall through to deterministic FNV-1a fallback
    }
  }

  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < token.length; i += 1) {
    const ch = token.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `t_${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

async function getReadyServiceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    return await navigator.serviceWorker.ready;
  } catch {
    return null;
  }
}

/**
 * Requests notification permission, registers /sw.js, fetches an FCM Web Push token,
 * and persists it at users/{uid}/fcmTokens/{tokenHash}.
 */
export async function enablePushNotifications(uid: string): Promise<PushEnableResult> {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    !('serviceWorker' in navigator)
  ) {
    return {
      ok: false,
      reason: 'unsupported',
      message: 'Background push notifications are not supported in this browser.',
    };
  }

  const messaging = await getFirebaseMessaging();
  if (!messaging) {
    return {
      ok: false,
      reason: 'unsupported',
      message: 'Push messaging is unavailable on this browser. Install FrameLog on Android or desktop Chrome.',
    };
  }

  const vapidKey = getVapidKey();
  if (!vapidKey) {
    return {
      ok: false,
      reason: 'missing_vapid',
      message: 'Push key (VITE_FIREBASE_VAPID_KEY) is not configured yet in environment settings.',
    };
  }

  let permission: NotificationPermission = Notification.permission;
  if (permission !== 'granted') {
    try {
      permission = await Notification.requestPermission();
    } catch {
      permission = Notification.permission;
    }
  }

  if (permission !== 'granted') {
    return {
      ok: false,
      reason: 'denied',
      message: 'Notifications are blocked. Allow alerts in browser or Android app settings.',
    };
  }

  const serviceWorkerRegistration = await getReadyServiceWorkerRegistration();
  if (!serviceWorkerRegistration) {
    return {
      ok: false,
      reason: 'sw_error',
      message: 'Could not activate the FrameLog service worker. Reload and try again.',
    };
  }

  try {
    const token = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration,
    });

    if (!token) {
      return {
        ok: false,
        reason: 'token_error',
        message: 'Could not generate a device push token. Please try again.',
      };
    }

    const tokenHash = await hashFcmToken(token);
    const tokenRef = doc(db, 'users', uid, 'fcmTokens', tokenHash);

    await setDoc(
      tokenRef,
      {
        token,
        updatedAt: Date.now(),
        platform: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
      },
      { merge: true }
    );

    writeStoredTokenHash(tokenHash);

    await firestoreService.updateUserSettings(uid, {
      pushEnabled: true,
    });

    return {
      ok: true,
      token,
      tokenHash,
      message: 'Background push notifications enabled for this device.',
    };
  } catch (err) {
    const detail =
      err instanceof Error && err.message
        ? err.message
        : 'Could not register this device for push notifications.';
    return {
      ok: false,
      reason: 'token_error',
      message: detail,
    };
  }
}

/**
 * Removes the current device's FCM token from Firestore users/{uid}/fcmTokens
 * and updates user settings cleanly.
 */
export async function disablePushNotifications(uid: string): Promise<void> {
  const hashesToDelete = new Set<string>();
  const storedHash = readStoredTokenHash();
  if (storedHash) {
    hashesToDelete.add(storedHash);
  }

  try {
    const messaging = await getFirebaseMessaging();
    const vapidKey = getVapidKey();
    if (messaging) {
      if (vapidKey) {
        const swReg = await getReadyServiceWorkerRegistration();
        if (swReg) {
          try {
            const currentToken = await getToken(messaging, {
              vapidKey,
              serviceWorkerRegistration: swReg,
            });
            if (currentToken) {
              hashesToDelete.add(await hashFcmToken(currentToken));
            }
          } catch {
            // Token may already be revoked or unavailable
          }
        }
      }

      try {
        await deleteToken(messaging);
      } catch {
        // Safe no-op if token already deleted
      }
    }
  } catch {
    // Non-fatal in unsupported browsers
  }

  await Promise.all(
    Array.from(hashesToDelete).map((tokenHash) =>
      deleteDoc(doc(db, 'users', uid, 'fcmTokens', tokenHash)).catch(() => undefined)
    )
  );

  writeStoredTokenHash(null);

  await firestoreService.updateUserSettings(uid, {
    pushEnabled: false,
  });
}

/**
 * Subscribes to foreground FCM messages when FrameLog is already open.
 * Returns a synchronous cleanup function safe for React useEffect.
 */
export function subscribeToForegroundMessages(
  onForegroundPush: (message: ForegroundPushMessage) => void
): () => void {
  let active = true;
  let unsubscribeFcm: (() => void) | null = null;

  void getFirebaseMessaging().then((messaging) => {
    if (!active || !messaging) return;
    unsubscribeFcm = onMessage(messaging, (payload: MessagePayload) => {
      const title =
        payload.notification?.title ||
        payload.data?.title ||
        'FrameLog';
      const body =
        payload.notification?.body ||
        payload.data?.body ||
        '';
      const url = payload.data?.url || '/?tab=log';
      const tag = payload.data?.tag || 'framelog-push';

      onForegroundPush({ title, body, url, tag });
    });
  });

  return () => {
    active = false;
    if (unsubscribeFcm) {
      unsubscribeFcm();
    }
  };
}

/**
 * Triggers a genuine server-side FCM background push to the logged-in user via /api/send-pushes.
 */
export async function sendRealTestPush(user: User): Promise<RealTestPushResult> {
  try {
    const idToken = await user.getIdToken();
    const response = await fetch(`/api/send-pushes?testUid=${encodeURIComponent(user.uid)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
    });

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        message: 'Live push endpoint is available on your deployed Vercel URL.',
      };
    }

    const data = (await response.json()) as {
      ok?: boolean;
      notificationsSent?: number;
      error?: string;
      message?: string;
    };

    if (!response.ok || !data.ok) {
      return {
        ok: false,
        message: data.error || data.message || 'Could not deliver test background push.',
      };
    }

    return {
      ok: true,
      notificationsSent: data.notificationsSent ?? 1,
      message: 'Live background push sent! Check your notifications in a moment.',
    };
  } catch {
    return {
      ok: false,
      message: 'Could not reach /api/send-pushes right now. Check your connection and try again.',
    };
  }
}
