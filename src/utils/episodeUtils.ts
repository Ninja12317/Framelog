import type { WorkLog } from '../types/workLog';
import { shiftIsoDays, toLocalIsoDate } from './metrics';

export interface RecentShowQuickFill {
  key: string;
  brand: string;
  show: string;
  nextEp: string;
  latestDate: string;
  latestTimestamp: number;
  usageCount: number;
}

export interface CloneSetupSource {
  sourceLog: WorkLog;
  isYesterday: boolean;
  nextEp: string;
}

/**
 * Intelligently increments the last numeric sequence in an episode label
 * while preserving prefix, separators, zero-padding, and any trailing suffix.
 *
 * Examples:
 * - "Ep 14" -> "Ep 15"
 * - "Episode 09" -> "Episode 10"
 * - "Episode 008" -> "Episode 009"
 * - "EP-7" -> "EP-8"
 * - "#12" -> "#13"
 * - "14" -> "15"
 * - "Pilot" -> ""
 */
export function incrementEpisodeLabel(lastLabel: string): string {
  const trimmed = lastLabel.trim();
  if (!trimmed) return '';

  const matches = Array.from(trimmed.matchAll(/\d+/g));
  if (matches.length === 0) return '';

  const lastMatch = matches[matches.length - 1];
  const digits = lastMatch[0];
  const startIndex = lastMatch.index ?? 0;
  const endIndex = startIndex + digits.length;

  const prefix = trimmed.slice(0, startIndex);
  const suffix = trimmed.slice(endIndex);

  const nextNumber = Number.parseInt(digits, 10) + 1;
  if (!Number.isFinite(nextNumber)) return '';

  const formattedNumber =
    digits.length > 1 && digits.startsWith('0')
      ? String(nextNumber).padStart(digits.length, '0')
      : String(nextNumber);

  return `${prefix}${formattedNumber}${suffix}`;
}

/**
 * Resolves the current calendar date in IST (Asia/Kolkata) as YYYY-MM-DD.
 */
export function getIstDateIso(now: Date = new Date()): string {
  try {
    const formatted = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
    if (/^\d{4}-\d{2}-\d{2}$/.test(formatted)) {
      return formatted;
    }
  } catch {
    // Fall back to local date if Intl timezone formatting is unavailable
  }
  return toLocalIsoDate(now);
}

/**
 * Resolves yesterday's calendar date in IST (Asia/Kolkata) as YYYY-MM-DD.
 */
export function getYesterdayIstIso(now: Date = new Date()): string {
  return shiftIsoDays(getIstDateIso(now), -1);
}

function getLogTimestamp(log: WorkLog): number {
  const updated = Number.isFinite(log.updatedAt) ? log.updatedAt : 0;
  const created = Number.isFinite(log.createdAt) ? log.createdAt : 0;
  return Math.max(updated, created);
}

function compareLogRecencyDesc(a: WorkLog, b: WorkLog): number {
  if (a.date !== b.date) {
    return b.date.localeCompare(a.date);
  }
  return getLogTimestamp(b) - getLogTimestamp(a);
}

/**
 * Finds the next incremented episode label from a work log's episodes array
 * by inspecting from the latest episode entry backward.
 */
export function getNextEpisodeFromLog(log: WorkLog): string {
  if (!log.episodes || log.episodes.length === 0) return '';
  for (let i = log.episodes.length - 1; i >= 0; i -= 1) {
    const candidate = incrementEpisodeLabel(log.episodes[i]?.episodeNo ?? '');
    if (candidate) {
      return candidate;
    }
  }
  return '';
}

/**
 * Extracts up to the top `limit` (default 5) most recently used unique (brand, show)
 * pairs from already-loaded workLogs, ordered by most recent log date/timestamp
 * and breaking ties by usage frequency.
 */
export function getRecentShowQuickFills(logs: WorkLog[], limit = 5): RecentShowQuickFill[] {
  if (!logs || logs.length === 0 || limit <= 0) return [];

  const sortedLogs = [...logs].sort(compareLogRecencyDesc);
  const groupMap = new Map<
    string,
    {
      brand: string;
      show: string;
      nextEp: string;
      latestDate: string;
      latestTimestamp: number;
      usageCount: number;
    }
  >();

  for (const log of sortedLogs) {
    const brand = log.brand?.trim() ?? '';
    const show = log.show?.trim() ?? '';
    if (!brand || !show) continue;

    const key = `${brand.toLowerCase()}::${show.toLowerCase()}`;
    const existing = groupMap.get(key);
    const predictedNext = getNextEpisodeFromLog(log);

    if (!existing) {
      groupMap.set(key, {
        brand,
        show,
        nextEp: predictedNext,
        latestDate: log.date,
        latestTimestamp: getLogTimestamp(log),
        usageCount: 1,
      });
    } else {
      existing.usageCount += 1;
      // If the latest log lacked a numbered episode label, backfill from the next most recent log
      if (!existing.nextEp && predictedNext) {
        existing.nextEp = predictedNext;
      }
    }
  }

  return Array.from(groupMap.entries())
    .map(([key, item]) => ({ key, ...item }))
    .sort((a, b) => {
      if (a.latestDate !== b.latestDate) {
        return b.latestDate.localeCompare(a.latestDate);
      }
      if (a.latestTimestamp !== b.latestTimestamp) {
        return b.latestTimestamp - a.latestTimestamp;
      }
      if (a.usageCount !== b.usageCount) {
        return b.usageCount - a.usageCount;
      }
      return a.show.localeCompare(b.show);
    })
    .slice(0, limit);
}

/**
 * Finds the best log to clone for the "Clone Yesterday's Setup" / "Clone Last Setup" button.
 * Prioritizes logs from yesterday (local IST date - 1 day); otherwise falls back to the
 * single most recent work log.
 */
export function findCloneSetupSource(
  logs: WorkLog[],
  yesterdayIstIso: string = getYesterdayIstIso()
): CloneSetupSource | null {
  const validLogs = logs.filter((l) => l.brand?.trim() && l.show?.trim());
  if (validLogs.length === 0) return null;

  const sortedAll = [...validLogs].sort(compareLogRecencyDesc);
  const yesterdayLogs = sortedAll.filter((l) => l.date === yesterdayIstIso);

  const isYesterday = yesterdayLogs.length > 0;
  const sourceLog = isYesterday ? yesterdayLogs[0] : sortedAll[0];

  let nextEp = getNextEpisodeFromLog(sourceLog);
  if (!nextEp) {
    const sourceKey = `${sourceLog.brand.trim().toLowerCase()}::${sourceLog.show.trim().toLowerCase()}`;
    for (const candidateLog of sortedAll) {
      const candidateKey = `${candidateLog.brand.trim().toLowerCase()}::${candidateLog.show.trim().toLowerCase()}`;
      if (candidateKey === sourceKey) {
        const predicted = getNextEpisodeFromLog(candidateLog);
        if (predicted) {
          nextEp = predicted;
          break;
        }
      }
    }
  }

  return {
    sourceLog,
    isYesterday,
    nextEp,
  };
}
