import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  DEFAULT_BRANDS,
  DEFAULT_SETTINGS,
  type EpisodeEntry,
  type UserProfileSettings,
  type WorkLog,
  type WorkLogDraft,
} from '../types/workLog';
import {
  clampMinutes,
  clampSeconds,
  computeDurationSeconds,
  normalizeEpisodes,
  toLocalIsoDate,
} from '../utils/metrics';
import { normalizeBillingRateConfig } from '../utils/earningsUtils';

export function generateUid(prefix = 'fl'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function toTimestampMillis(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (
    typeof val === 'object' &&
    val !== null &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function normalizeWorkLogDoc(id: string, raw: Record<string, unknown>): WorkLog {
  let episodes: EpisodeEntry[] = [];

  if (Array.isArray(raw.episodes) && raw.episodes.length > 0) {
    episodes = raw.episodes.map((ep, idx) => {
      const rec = (ep ?? {}) as Partial<EpisodeEntry>;
      const min = clampMinutes(Number(rec.durationMin ?? 0));
      const sec = clampSeconds(Number(rec.durationSec ?? 0));
      return {
        id: typeof rec.id === 'string' && rec.id ? rec.id : `ep_${idx + 1}`,
        episodeNo: typeof rec.episodeNo === 'string' ? rec.episodeNo : '',
        durationMin: min,
        durationSec: sec,
        durationSeconds: computeDurationSeconds(min, sec),
      };
    });
  } else {
    const min = clampMinutes(Number(raw.durationMin ?? 0));
    const sec = clampSeconds(Number(raw.durationSec ?? 0));
    episodes = [
      {
        id: 'ep_1',
        episodeNo: typeof raw.episodeNo === 'string' ? raw.episodeNo : 'Ep 01',
        durationMin: min,
        durationSec: sec,
        durationSeconds: computeDurationSeconds(min, sec),
      },
    ];
  }

  const totalDurationSeconds = episodes.reduce((sum, ep) => sum + ep.durationSeconds, 0);

  return {
    id,
    date:
      typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date)
        ? raw.date
        : toLocalIsoDate(),
    brand: typeof raw.brand === 'string' && raw.brand.trim() ? raw.brand.trim() : 'KukuFM',
    show: typeof raw.show === 'string' && raw.show.trim() ? raw.show.trim() : 'Untitled Show',
    episodes,
    totalDurationSeconds,
    creations: typeof raw.creations === 'string' ? raw.creations : '',
    corrections: typeof raw.corrections === 'string' ? raw.corrections : '',
    extraCorrections: typeof raw.extraCorrections === 'string' ? raw.extraCorrections : '',
    description: typeof raw.description === 'string' ? raw.description : '',
    createdAt: toTimestampMillis(raw.createdAt),
    updatedAt: toTimestampMillis(raw.updatedAt),
  };
}

export function normalizeSettingsDoc(
  raw: Partial<UserProfileSettings> | null | undefined,
  fallback?: { displayName?: string | null; email?: string | null; photoURL?: string | null }
): UserProfileSettings {
  const brands =
    Array.isArray(raw?.customBrands) && raw.customBrands.length > 0
      ? Array.from(new Set(raw.customBrands.map((b) => String(b).trim()).filter(Boolean)))
      : [...DEFAULT_BRANDS];

  return {
    displayName:
      typeof raw?.displayName === 'string' && raw.displayName.trim()
        ? raw.displayName.trim()
        : fallback?.displayName?.trim() || DEFAULT_SETTINGS.displayName,
    email:
      typeof raw?.email === 'string' && raw.email.trim()
        ? raw.email.trim()
        : fallback?.email?.trim() || '',
    photoURL:
      typeof raw?.photoURL === 'string'
        ? raw.photoURL
        : fallback?.photoURL || '',
    roleTitle:
      typeof raw?.roleTitle === 'string' && raw.roleTitle.trim()
        ? raw.roleTitle.trim()
        : DEFAULT_SETTINGS.roleTitle,
    bioDescription:
      typeof raw?.bioDescription === 'string'
        ? raw.bioDescription
        : DEFAULT_SETTINGS.bioDescription,
    monthlyGoalMinutes:
      typeof raw?.monthlyGoalMinutes === 'number' && raw.monthlyGoalMinutes >= 60
        ? Math.round(raw.monthlyGoalMinutes)
        : DEFAULT_SETTINGS.monthlyGoalMinutes,
    dailyTargetMinutes:
      typeof raw?.dailyTargetMinutes === 'number' && raw.dailyTargetMinutes >= 5
        ? Math.round(raw.dailyTargetMinutes)
        : DEFAULT_SETTINGS.dailyTargetMinutes,
    customBrands: brands,
    theme: raw?.theme === 'light' ? 'light' : 'dark',
    teamsWaitlist: Boolean(raw?.teamsWaitlist),
    pushEnabled: Boolean(raw?.pushEnabled),
    reminderEnabled: Boolean(raw?.reminderEnabled),
    reminderTime:
      typeof raw?.reminderTime === 'string' && /^\d{2}:\d{2}$/.test(raw.reminderTime)
        ? raw.reminderTime
        : DEFAULT_SETTINGS.reminderTime,
    funNudgesEnabled:
      typeof raw?.funNudgesEnabled === 'boolean'
        ? raw.funNudgesEnabled
        : DEFAULT_SETTINGS.funNudgesEnabled,
    funNudgeCount: raw?.funNudgeCount === 5 ? 5 : 4,
    ...(raw?.billingRateConfig
      ? { billingRateConfig: normalizeBillingRateConfig(raw.billingRateConfig) }
      : {}),
    updatedAt: typeof raw?.updatedAt === 'number' ? raw.updatedAt : Date.now(),
  };
}

function workLogsColRef(uid: string) {
  return collection(db, 'users', uid, 'workLogs');
}

function profileDocRef(uid: string) {
  return doc(db, 'users', uid, 'settings', 'profile');
}

export const firestoreService = {
  /**
   * Ensures a user's Firestore settings/profile doc exists on first sign-in.
   */
  async ensureUserProfile(user: {
    uid: string;
    displayName?: string | null;
    email?: string | null;
    photoURL?: string | null;
  }): Promise<UserProfileSettings> {
    const ref = profileDocRef(user.uid);
    const snap = await getDoc(ref);

    if (!snap.exists()) {
      const initial = normalizeSettingsDoc(null, {
        displayName: user.displayName,
        email: user.email,
        photoURL: user.photoURL,
      });
      await setDoc(ref, { ...initial, updatedAt: Date.now() });
      return initial;
    }

    const existing = normalizeSettingsDoc(snap.data() as Partial<UserProfileSettings>, {
      displayName: user.displayName,
      email: user.email,
      photoURL: user.photoURL,
    });

    // Backfill email or photoURL if newly provided by Google Auth
    const patch: Partial<UserProfileSettings> = {};
    if (!snap.data()?.email && user.email) patch.email = user.email;
    if (!snap.data()?.photoURL && user.photoURL) patch.photoURL = user.photoURL;
    if (Object.keys(patch).length > 0) {
      await setDoc(ref, { ...patch, updatedAt: Date.now() }, { merge: true });
    }

    return existing;
  },

  /**
   * Real-time subscription to users/{uid}/workLogs ordered by date desc, createdAt desc.
   */
  subscribeToWorkLogs(
    uid: string,
    onData: (logs: WorkLog[]) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    const q = query(workLogsColRef(uid), orderBy('date', 'desc'));
    return onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs
          .map((d) => normalizeWorkLogDoc(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => (b.date !== a.date ? b.date.localeCompare(a.date) : b.createdAt - a.createdAt));
        onData(items);
      },
      (err) => {
        if (onError) onError(err);
      }
    );
  },

  /**
   * Real-time subscription to users/{uid}/settings/profile.
   */
  subscribeToUserSettings(
    uid: string,
    fallback: { displayName?: string | null; email?: string | null; photoURL?: string | null },
    onData: (settings: UserProfileSettings) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    const ref = profileDocRef(uid);
    return onSnapshot(
      ref,
      (snapshot) => {
        if (snapshot.exists()) {
          onData(normalizeSettingsDoc(snapshot.data() as Partial<UserProfileSettings>, fallback));
        } else {
          onData(normalizeSettingsDoc(null, fallback));
        }
      },
      (err) => {
        if (onError) onError(err);
      }
    );
  },

  async createWorkLog(uid: string, draft: WorkLogDraft): Promise<WorkLog> {
    const now = Date.now();
    const episodes = normalizeEpisodes(draft.episodes);
    const totalDurationSeconds = episodes.reduce((sum, ep) => sum + ep.durationSeconds, 0);
    const logRef = doc(workLogsColRef(uid));

    const record: WorkLog = {
      id: logRef.id,
      date: draft.date,
      brand: draft.brand.trim(),
      show: draft.show.trim(),
      episodes,
      totalDurationSeconds,
      creations: draft.creations.trim(),
      corrections: draft.corrections.trim(),
      extraCorrections: draft.extraCorrections.trim(),
      description: draft.description.trim(),
      createdAt: now,
      updatedAt: now,
    };

    const { id: _ignored, ...firestorePayload } = record;
    await setDoc(logRef, firestorePayload);
    return record;
  },

  async updateWorkLog(uid: string, logId: string, draft: WorkLogDraft): Promise<void> {
    const episodes = normalizeEpisodes(draft.episodes);
    const totalDurationSeconds = episodes.reduce((sum, ep) => sum + ep.durationSeconds, 0);
    const logRef = doc(db, 'users', uid, 'workLogs', logId);

    await updateDoc(logRef, {
      date: draft.date,
      brand: draft.brand.trim(),
      show: draft.show.trim(),
      episodes,
      totalDurationSeconds,
      creations: draft.creations.trim(),
      corrections: draft.corrections.trim(),
      extraCorrections: draft.extraCorrections.trim(),
      description: draft.description.trim(),
      updatedAt: Date.now(),
    });
  },

  async deleteWorkLog(uid: string, logId: string): Promise<void> {
    const logRef = doc(db, 'users', uid, 'workLogs', logId);
    await deleteDoc(logRef);
  },

  /**
   * Saves multiple dated work logs atomically in chunked Firestore writeBatch commits (max 450 per commit)
   * and returns the created WorkLog records with their Firestore document IDs for Undo support.
   */
  async createWorkLogsBatch(uid: string, drafts: WorkLogDraft[]): Promise<WorkLog[]> {
    if (drafts.length === 0) return [];
    const baseNow = Date.now();
    const createdRecords: WorkLog[] = [];
    const chunkSize = 450;

    for (let i = 0; i < drafts.length; i += chunkSize) {
      const batch = writeBatch(db);
      const slice = drafts.slice(i, i + chunkSize);

      for (let j = 0; j < slice.length; j += 1) {
        const draft = slice[j];
        const episodes = normalizeEpisodes(draft.episodes);
        const totalDurationSeconds = episodes.reduce((sum, ep) => sum + ep.durationSeconds, 0);
        const logRef = doc(workLogsColRef(uid));
        const ts = baseNow + i + j;

        const record: WorkLog = {
          id: logRef.id,
          date: draft.date,
          brand: draft.brand.trim(),
          show: draft.show.trim(),
          episodes,
          totalDurationSeconds,
          creations: draft.creations.trim(),
          corrections: draft.corrections.trim(),
          extraCorrections: draft.extraCorrections.trim(),
          description: draft.description.trim(),
          createdAt: ts,
          updatedAt: ts,
        };

        const { id: _ignored, ...firestorePayload } = record;
        batch.set(logRef, firestorePayload);
        createdRecords.push(record);
      }

      await batch.commit();
    }

    return createdRecords;
  },

  /**
   * Deletes specific workLog document IDs in chunked writeBatch commits (used for multi-date Undo).
   */
  async deleteWorkLogsBatch(uid: string, logIds: string[]): Promise<void> {
    const uniqueIds = Array.from(new Set(logIds.filter(Boolean)));
    if (uniqueIds.length === 0) return;
    const chunkSize = 450;

    for (let i = 0; i < uniqueIds.length; i += chunkSize) {
      const batch = writeBatch(db);
      const slice = uniqueIds.slice(i, i + chunkSize);
      for (const id of slice) {
        batch.delete(doc(db, 'users', uid, 'workLogs', id));
      }
      await batch.commit();
    }
  },

  async updateUserSettings(uid: string, patch: Partial<UserProfileSettings>): Promise<void> {
    const ref = profileDocRef(uid);
    await setDoc(ref, { ...patch, updatedAt: Date.now() }, { merge: true });
  },

  /**
   * Safely deletes all workLog documents for the authenticated user using Firestore writeBatch.
   */
  async resetAllWorkLogs(uid: string): Promise<void> {
    const snap = await getDocs(workLogsColRef(uid));
    if (snap.empty) return;

    const docs = snap.docs;
    const chunkSize = 450;
    for (let i = 0; i < docs.length; i += chunkSize) {
      const batch = writeBatch(db);
      const slice = docs.slice(i, i + chunkSize);
      for (const d of slice) {
        batch.delete(d.ref);
      }
      await batch.commit();
    }
  },
};
