import type { NavTab } from '../types/workLog';
import { toLocalIsoDate } from './metrics';

export const DEFAULT_REMINDER_TIME = '18:00';

export interface ReminderStateRecord {
  enabled: boolean;
  time: string; // "HH:MM" 24-hour local time
  lastLoggedDate: string | null; // "YYYY-MM-DD"
  lastNotifiedDate: string | null; // "YYYY-MM-DD"
  currentStreak: number;
}

export function isValidReminderTime(time: string): boolean {
  if (!/^\d{2}:\d{2}$/.test(time)) return false;
  const [hh, mm] = time.split(':').map(Number);
  return hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59;
}

export function normalizeReminderTime(time: unknown): string {
  if (typeof time === 'string' && isValidReminderTime(time)) {
    return time;
  }
  return DEFAULT_REMINDER_TIME;
}

export function parseTimeToMinutes(time: string): number {
  const safe = normalizeReminderTime(time);
  const [hh, mm] = safe.split(':').map(Number);
  return hh * 60 + mm;
}

/**
 * Formats 24-hour "HH:MM" time into human-readable 12-hour format (e.g., "18:00" -> "6:00 PM").
 */
export function formatReminderTime12h(time: string): string {
  const safe = normalizeReminderTime(time);
  const [hh, mm] = safe.split(':').map(Number);
  const period = hh >= 12 ? 'PM' : 'AM';
  const hour12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${hour12}:${String(mm).padStart(2, '0')} ${period}`;
}

/**
 * Pure decision gate mirrored by public/sw.js:
 * Fires only if enabled, local time >= reminderTime, today has not been logged,
 * and we have not already sent a reminder today.
 */
export function shouldFireDailyReminder(
  state: ReminderStateRecord | null | undefined,
  now: Date = new Date()
): boolean {
  if (!state || !state.enabled) return false;

  const todayIso = toLocalIsoDate(now);
  if (state.lastLoggedDate === todayIso) return false;
  if (state.lastNotifiedDate === todayIso) return false;

  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const targetMinutes = parseTimeToMinutes(state.time);

  return currentMinutes >= targetMinutes;
}

/**
 * Reads an optional ?tab= query parameter (e.g., /?tab=log from notification click)
 * and resolves it safely to a valid NavTab.
 */
export function resolveInitialTabFromSearch(search: string): NavTab {
  if (!search) return 'dashboard';
  const params = new URLSearchParams(search);
  const tab = params.get('tab');
  if (
    tab === 'dashboard' ||
    tab === 'log' ||
    tab === 'history' ||
    tab === 'insights' ||
    tab === 'teams'
  ) {
    return tab;
  }
  return 'dashboard';
}
