import { toLocalIsoDate } from '../utils/metrics';
import {
  DEFAULT_REMINDER_TIME,
  normalizeReminderTime,
  shouldFireDailyReminder,
  type ReminderStateRecord,
} from '../utils/reminderLogic';

const IDB_NAME = 'framelog-reminders-db';
const IDB_VERSION = 1;
const IDB_STORE = 'state';
const IDB_KEY = 'dailyReminder';
const PERIODIC_SYNC_TAG = 'framelog-daily-reminder';

export type NotificationPermissionState = NotificationPermission | 'unsupported';

interface PeriodicSyncManagerLike {
  register: (tag: string, options?: { minInterval?: number }) => Promise<void>;
  unregister?: (tag: string) => Promise<void>;
}

interface ExtendedServiceWorkerRegistration extends ServiceWorkerRegistration {
  periodicSync?: PeriodicSyncManagerLike;
}

function openReminderDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function readReminderState(): Promise<ReminderStateRecord | null> {
  const db = await openReminderDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_KEY);
      req.onsuccess = () => {
        resolve((req.result as ReminderStateRecord | undefined) ?? null);
      };
      req.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function writeReminderState(record: ReminderStateRecord): Promise<void> {
  const db = await openReminderDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(record, IDB_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

/**
 * Syncs the lightweight reminder state into IndexedDB so public/sw.js can read it
 * outside the React lifecycle. Preserves existing lastNotifiedDate automatically.
 */
export async function syncReminderState(input: {
  enabled: boolean;
  time: string;
  lastLoggedDate: string | null;
  currentStreak: number;
}): Promise<ReminderStateRecord> {
  const existing = await readReminderState();
  const next: ReminderStateRecord = {
    enabled: Boolean(input.enabled),
    time: normalizeReminderTime(input.time || DEFAULT_REMINDER_TIME),
    lastLoggedDate: input.lastLoggedDate,
    lastNotifiedDate: existing?.lastNotifiedDate ?? null,
    currentStreak: Math.max(0, Math.floor(input.currentStreak || 0)),
  };

  await writeReminderState(next);
  return next;
}

export function getNotificationPermissionState(): NotificationPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') {
    return 'granted';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function registerPeriodicReminderSync(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return false;
  }
  try {
    const registration = (await navigator.serviceWorker.ready) as ExtendedServiceWorkerRegistration;
    if (!registration.periodicSync) return false;
    await registration.periodicSync.register(PERIODIC_SYNC_TAG, {
      minInterval: 60 * 60 * 1000,
    });
    return true;
  } catch {
    // Periodic Background Sync is restricted to installed Chrome/Android PWAs & TWAs
    return false;
  }
}

export async function unregisterPeriodicReminderSync(): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }
  try {
    const registration = (await navigator.serviceWorker.ready) as ExtendedServiceWorkerRegistration;
    if (registration.periodicSync?.unregister) {
      await registration.periodicSync.unregister(PERIODIC_SYNC_TAG);
    }
  } catch {
    // Safe no-op if unsupported
  }
}

/**
 * Triggers the Service Worker to evaluate the reminder schedule right now.
 * Falls back gracefully to a foreground notification if the SW is not yet active.
 */
export async function triggerServiceWorkerReminderCheck(): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  if ('serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.ready;
      const targetWorker = registration.active || navigator.serviceWorker.controller;
      if (targetWorker) {
        targetWorker.postMessage({ type: 'CHECK_DAILY_REMINDER' });
        return;
      }
    } catch {
      // Fall through to foreground check
    }
  }

  const state = await readReminderState();
  if (!shouldFireDailyReminder(state)) return;

  const todayIso = toLocalIsoDate();
  if (state) {
    await writeReminderState({ ...state, lastNotifiedDate: todayIso });
  }

  try {
    const notification = new Notification('FrameLog — Keep Your Streak Alive', {
      body: "You haven't logged today's AI video work yet. Tap to record your episodes.",
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: PERIODIC_SYNC_TAG,
    });
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
  } catch {
    // Ignore restricted Notification constructor environments
  }
}

/**
 * Immediately fires a real Service Worker notification so creators can test alerts on mobile/desktop.
 */
export async function sendTestStreakNotification(
  currentStreak: number
): Promise<{ ok: boolean; reason?: 'unsupported' | 'denied' | 'error' }> {
  const permission = await requestNotificationPermission();
  if (permission === 'unsupported') {
    return { ok: false, reason: 'unsupported' };
  }
  if (permission !== 'granted') {
    return { ok: false, reason: 'denied' };
  }

  const streakCopy =
    currentStreak > 0
      ? `Your ${currentStreak}-day streak is live. Tap to jump straight into Log Your Work.`
      : "You haven't logged today's AI video work yet. Tap to record your episodes.";

  const title = 'FrameLog — Keep Your Streak Alive';
  const options: NotificationOptions & { vibrate?: number[] } = {
    body: streakCopy,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: 'framelog-daily-reminder-test',
    vibrate: [150, 80, 150],
    data: { url: '/?tab=log' },
  };

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.ready;
      if (registration && typeof registration.showNotification === 'function') {
        await registration.showNotification(title, options);
        return { ok: true };
      }
    } catch {
      // Fall through to standard Notification API
    }
  }

  try {
    const notif = new Notification(title, options);
    notif.onclick = () => {
      window.focus();
      notif.close();
    };
    return { ok: true };
  } catch {
    return { ok: false, reason: 'error' };
  }
}
