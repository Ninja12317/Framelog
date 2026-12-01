const CACHE_NAME = 'framelog-shell-v2';
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icons/icon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/apple-touch-icon.png',
];

const BYPASS_HOSTS = [
  'googleapis.com',
  'firestore.googleapis.com',
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'firebaseapp.com',
  'firebaseio.com',
  'fcm.googleapis.com',
  'fcmregistrations.googleapis.com',
  'firebaseinstallations.googleapis.com',
  'gstatic.com',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never intercept cross-origin or Firebase/Google API calls
  if (url.origin !== self.location.origin) return;
  if (BYPASS_HOSTS.some((host) => url.hostname.endsWith(host))) return;

  // Never cache API endpoints, Digital Asset Links, APK downloads, or Vite dev module streams
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/.well-known/') ||
    url.pathname.startsWith('/downloads/') ||
    url.pathname.endsWith('.apk') ||
    url.pathname.startsWith('/@vite') ||
    url.pathname.startsWith('/@react-refresh') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/node_modules/')
  ) {
    return;
  }

  // Safe Network-First strategy with cached shell fallback for offline resilience
  event.respondWith(
    fetch(request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.ok && networkResponse.type === 'basic') {
          const clone = networkResponse.clone();
          void caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return networkResponse;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === 'navigate') {
          const shell = await caches.match('/index.html');
          if (shell) return shell;
        }
        return new Response('Offline', { status: 503, statusText: 'Offline' });
      })
  );
});

// ================================================================
// DAILY STREAK REMINDER + FCM BACKGROUND PUSH + NOTIFICATION CLICK
// ================================================================
const REMINDER_DB_NAME = 'framelog-reminders-db';
const REMINDER_DB_VERSION = 1;
const REMINDER_STORE = 'state';
const REMINDER_KEY = 'dailyReminder';
const REMINDER_TAG = 'framelog-daily-reminder';

function padTwoDigits(n) {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function getLocalTodayIso(date) {
  const d = date || new Date();
  return `${d.getFullYear()}-${padTwoDigits(d.getMonth() + 1)}-${padTwoDigits(d.getDate())}`;
}

function parseReminderMinutes(timeStr) {
  if (typeof timeStr !== 'string' || !/^\d{2}:\d{2}$/.test(timeStr)) {
    return 18 * 60;
  }
  const parts = timeStr.split(':');
  const hh = Number(parts[0]);
  const mm = Number(parts[1]);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return 18 * 60;
  return hh * 60 + mm;
}

function sanitizeTargetUrl(rawUrl) {
  if (typeof rawUrl === 'string' && rawUrl.startsWith('/') && !rawUrl.startsWith('//')) {
    return rawUrl;
  }
  return '/?tab=log';
}

function extractTabFromUrl(targetUrl) {
  try {
    const parsed = new URL(targetUrl, self.location.origin);
    const tab = parsed.searchParams.get('tab');
    if (
      tab === 'dashboard' ||
      tab === 'log' ||
      tab === 'history' ||
      tab === 'insights' ||
      tab === 'teams'
    ) {
      return tab;
    }
  } catch {
    // Fallback below
  }
  return 'log';
}

function openReminderIdb() {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(REMINDER_DB_NAME, REMINDER_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(REMINDER_STORE)) {
          db.createObjectStore(REMINDER_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readReminderRecord() {
  const db = await openReminderIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(REMINDER_STORE, 'readonly');
      const req = tx.objectStore(REMINDER_STORE).get(REMINDER_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function writeReminderRecord(record) {
  const db = await openReminderIdb();
  if (!db) return;
  await new Promise((resolve) => {
    try {
      const tx = db.transaction(REMINDER_STORE, 'readwrite');
      tx.objectStore(REMINDER_STORE).put(record, REMINDER_KEY);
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

async function checkAndFireDailyReminder() {
  const record = await readReminderRecord();
  if (!record || record.enabled !== true) return;

  const now = new Date();
  const today = getLocalTodayIso(now);

  if (record.lastLoggedDate === today) return;
  if (record.lastNotifiedDate === today) return;

  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const targetMinutes = parseReminderMinutes(record.time);
  if (currentMinutes < targetMinutes) return;

  await self.registration.showNotification('FrameLog — Keep Your Streak Alive', {
    body: "You haven't logged today's AI video work yet. Tap to record your episodes.",
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: REMINDER_TAG,
    renotify: true,
    vibrate: [140, 60, 140],
    data: { url: '/?tab=log' },
  });

  await writeReminderRecord({
    ...record,
    lastNotifiedDate: today,
  });
}

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'CHECK_DAILY_REMINDER') {
    event.waitUntil(checkAndFireDailyReminder());
  }
});

self.addEventListener('periodicsync', (event) => {
  if (event.tag === REMINDER_TAG) {
    event.waitUntil(checkAndFireDailyReminder());
  }
});

self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      try {
        payload = { data: { body: event.data.text() } };
      } catch {
        payload = {};
      }
    }
  }

  const content = payload.notification || payload.data || {};
  const title = content.title || payload.title || 'FrameLog';
  const body =
    content.body ||
    payload.body ||
    "Time to check in on today's AI video episodes.";
  const targetUrl = sanitizeTargetUrl(
    (payload.data && payload.data.url) || payload.url || '/?tab=log'
  );
  const tag = (payload.data && payload.data.tag) || payload.tag || 'framelog-push';

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag,
      renotify: true,
      vibrate: [140, 60, 140],
      data: { url: targetUrl },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = sanitizeTargetUrl(
    (event.notification.data && event.notification.data.url) || '/?tab=log'
  );
  const targetTab = extractTabFromUrl(targetUrl);

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.startsWith(self.location.origin) && 'focus' in client) {
            client.postMessage({ type: 'NAVIGATE_TAB', tab: targetTab });
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
