import type { WorkLog } from '../types/workLog';
import {
  calculateLongestStreak,
  formatDurationClock,
  parseLocalIsoDate,
  shiftIsoDays,
} from './metrics';
import { countWorkUnits } from './efficiencyAnalytics';
import { getIstDateIso } from './episodeUtils';

export type AchievementCategory = 'daily' | 'weekly' | 'monthly' | 'all_time';

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  category: AchievementCategory;
  iconKey:
    | 'flame'
    | 'zap'
    | 'trophy'
    | 'calendar'
    | 'clock'
    | 'award'
    | 'crown'
    | 'star'
    | 'shield'
    | 'sparkles'
    | 'rocket'
    | 'check';
  unlocked: boolean;
  unlockedDate: string | null;
  currentValue: number; // seconds, days, or episodes depending on unit
  targetValue: number;
  unit: 'seconds' | 'days' | 'episodes';
  progressPercent: number;
  progressLabel: string; // e.g. "18:20 / 30:00" or "4 / 7 days"
}

export interface NextMilestoneSummary {
  badge: AchievementBadge | null;
  progressPercent: number;
  headline: string; // e.g. "42:15 / 60:00 mins this week → Weekly 60m Club"
  shortProgress: string;
  allUnlocked: boolean;
}

export interface AchievementsSummary {
  badges: AchievementBadge[];
  grouped: {
    daily: AchievementBadge[];
    weekly: AchievementBadge[];
    monthly: AchievementBadge[];
    all_time: AchievementBadge[];
  };
  unlockedCount: number;
  totalCount: number;
  recentUnlocked: AchievementBadge[];
  totalLoggedSeconds: number;
  creatorTier: string;
  nextMilestone: NextMilestoneSummary;
}

/**
 * Returns the Sunday ISO date (YYYY-MM-DD) for the week containing `dateIso`.
 */
export function getWeekStartIso(dateIso: string): string {
  const d = parseLocalIsoDate(dateIso);
  return shiftIsoDays(dateIso, -d.getDay());
}

/**
 * Formats seconds as MM:SS for minute-based milestones (even above 60m, e.g. "60:00", "120:00")
 * so progress displays match creator expectations cleanly (e.g., "42:15 / 60:00").
 */
export function formatMilestoneMinutesClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function clampPct(current: number, target: number): number {
  if (target <= 0) return 100;
  return Math.max(0, Math.min(100, Math.round((current / target) * 100)));
}

function resolveCreatorTier(totalSeconds: number, unlockedCount: number): string {
  const totalMins = totalSeconds / 60;
  if (unlockedCount >= 10 || totalMins >= 600) return 'Studio Legend';
  if (unlockedCount >= 7 || totalMins >= 300) return 'Master Producer';
  if (unlockedCount >= 4 || totalMins >= 120) return 'Episodic Pro';
  if (unlockedCount >= 2 || totalMins >= 30) return 'Rising Creator';
  return 'Rookie Cutter';
}

interface PeriodBucket {
  key: string;
  totalSeconds: number;
  episodeCount: number;
  latestDate: string;
  reworkUnits: number;
}

/**
 * Pure client-side achievement & milestone engine using IST local calendar boundaries.
 * Zero extra Firestore reads — runs deterministically over already-loaded `workLogs`.
 */
export function calculateAchievements(
  logs: WorkLog[],
  todayIstIso: string = getIstDateIso()
): AchievementsSummary {
  const dailyMap = new Map<string, PeriodBucket>();
  const weeklyMap = new Map<string, PeriodBucket>();
  const monthlyMap = new Map<string, PeriodBucket>();

  let totalLoggedSeconds = 0;

  // Sort chronologically ascending to find unlock dates cleanly
  const chronological = [...logs].sort((a, b) =>
    a.date !== b.date ? a.date.localeCompare(b.date) : a.createdAt - b.createdAt
  );

  for (const log of chronological) {
    const secs = Math.max(0, log.totalDurationSeconds || 0);
    const eps = log.episodes?.length || 0;
    const rework = countWorkUnits(log.corrections) + countWorkUnits(log.extraCorrections);
    totalLoggedSeconds += secs;

    // Daily bucket
    const dayKey = log.date;
    const dPrev = dailyMap.get(dayKey) ?? {
      key: dayKey,
      totalSeconds: 0,
      episodeCount: 0,
      latestDate: log.date,
      reworkUnits: 0,
    };
    dPrev.totalSeconds += secs;
    dPrev.episodeCount += eps;
    dPrev.reworkUnits += rework;
    dailyMap.set(dayKey, dPrev);

    // Weekly bucket (Sun-Sat)
    const weekKey = getWeekStartIso(log.date);
    const wPrev = weeklyMap.get(weekKey) ?? {
      key: weekKey,
      totalSeconds: 0,
      episodeCount: 0,
      latestDate: log.date,
      reworkUnits: 0,
    };
    wPrev.totalSeconds += secs;
    wPrev.episodeCount += eps;
    wPrev.reworkUnits += rework;
    if (log.date > wPrev.latestDate) wPrev.latestDate = log.date;
    weeklyMap.set(weekKey, wPrev);

    // Monthly bucket (YYYY-MM)
    const monthKey = log.date.slice(0, 7);
    const mPrev = monthlyMap.get(monthKey) ?? {
      key: monthKey,
      totalSeconds: 0,
      episodeCount: 0,
      latestDate: log.date,
      reworkUnits: 0,
    };
    mPrev.totalSeconds += secs;
    mPrev.episodeCount += eps;
    mPrev.reworkUnits += rework;
    if (log.date > mPrev.latestDate) mPrev.latestDate = log.date;
    monthlyMap.set(monthKey, mPrev);
  }

  const currentWeekKey = getWeekStartIso(todayIstIso);
  const currentMonthKey = todayIstIso.slice(0, 7);

  const todaySeconds = dailyMap.get(todayIstIso)?.totalSeconds ?? 0;
  const thisWeekSeconds = weeklyMap.get(currentWeekKey)?.totalSeconds ?? 0;
  const thisMonthSeconds = monthlyMap.get(currentMonthKey)?.totalSeconds ?? 0;

  // Helper to evaluate a threshold across period buckets
  const evalBucketThreshold = (
    map: Map<string, PeriodBucket>,
    targetSeconds: number
  ): { unlocked: boolean; unlockedDate: string | null; bestSeconds: number } => {
    let bestSeconds = 0;
    let latestUnlockDate: string | null = null;
    for (const bucket of map.values()) {
      if (bucket.totalSeconds > bestSeconds) {
        bestSeconds = bucket.totalSeconds;
      }
      if (bucket.totalSeconds >= targetSeconds) {
        if (!latestUnlockDate || bucket.latestDate > latestUnlockDate) {
          latestUnlockDate = bucket.latestDate;
        }
      }
    }
    return {
      unlocked: latestUnlockDate !== null,
      unlockedDate: latestUnlockDate,
      bestSeconds,
    };
  };

  // All-time First Hour unlock date
  let cumulativeSecs = 0;
  let firstHourUnlockDate: string | null = null;
  for (const log of chronological) {
    cumulativeSecs += Math.max(0, log.totalDurationSeconds || 0);
    if (!firstHourUnlockDate && cumulativeSecs >= 3600) {
      firstHourUnlockDate = log.date;
    }
  }

  // 7-Day Iron Streak
  const longestStreak = calculateLongestStreak(chronological);
  let sevenDayUnlockDate: string | null = null;
  if (longestStreak >= 7) {
    const uniqueDates = Array.from(new Set(chronological.map((l) => l.date))).sort((a, b) =>
      a.localeCompare(b)
    );
    let run = 1;
    for (let i = 1; i < uniqueDates.length; i += 1) {
      if (uniqueDates[i] === shiftIsoDays(uniqueDates[i - 1], 1)) {
        run += 1;
        if (run >= 7) {
          sevenDayUnlockDate = uniqueDates[i];
        }
      } else {
        run = 1;
      }
    }
  }

  // Zero-Rework Week: 5+ logged episodes in a single calendar week with 0 corrections/extraCorrections
  let bestCleanWeekEps = 0;
  let zeroReworkUnlockDate: string | null = null;
  for (const week of weeklyMap.values()) {
    if (week.reworkUnits === 0) {
      if (week.episodeCount > bestCleanWeekEps) {
        bestCleanWeekEps = week.episodeCount;
      }
      if (week.episodeCount >= 5) {
        if (!zeroReworkUnlockDate || week.latestDate > zeroReworkUnlockDate) {
          zeroReworkUnlockDate = week.latestDate;
        }
      }
    }
  }

  const makeTimeBadge = (
    id: string,
    title: string,
    description: string,
    category: AchievementCategory,
    iconKey: AchievementBadge['iconKey'],
    targetMinutes: number,
    map: Map<string, PeriodBucket>
  ): AchievementBadge => {
    const targetSeconds = targetMinutes * 60;
    const res = evalBucketThreshold(map, targetSeconds);
    const current = res.unlocked ? Math.max(targetSeconds, res.bestSeconds) : res.bestSeconds;
    return {
      id,
      title,
      description,
      category,
      iconKey,
      unlocked: res.unlocked,
      unlockedDate: res.unlockedDate,
      currentValue: current,
      targetValue: targetSeconds,
      unit: 'seconds',
      progressPercent: clampPct(current, targetSeconds),
      progressLabel: `${formatMilestoneMinutesClock(Math.min(current, targetSeconds))} / ${formatMilestoneMinutesClock(targetSeconds)}`,
    };
  };

  const dailyBadges: AchievementBadge[] = [
    makeTimeBadge(
      'daily-warmup',
      'Daily Warmup',
      'Log 5+ minutes of video in a single day',
      'daily',
      'flame',
      5,
      dailyMap
    ),
    makeTimeBadge(
      'daily-sprinter',
      'Daily Sprinter',
      'Log 15+ minutes of video in a single day',
      'daily',
      'zap',
      15,
      dailyMap
    ),
    makeTimeBadge(
      'studio-marathon',
      'Studio Marathon',
      'Log 30+ minutes of video in a single day',
      'daily',
      'trophy',
      30,
      dailyMap
    ),
  ];

  const weeklyBadges: AchievementBadge[] = [
    makeTimeBadge(
      'weekly-rhythm',
      'Weekly Rhythm',
      'Produce 30+ minutes in a calendar week',
      'weekly',
      'calendar',
      30,
      weeklyMap
    ),
    makeTimeBadge(
      'weekly-60m-club',
      'Weekly 60m Club',
      'Produce 60+ minutes in a calendar week',
      'weekly',
      'award',
      60,
      weeklyMap
    ),
    makeTimeBadge(
      'weekly-powerhouse',
      'Weekly Powerhouse',
      'Produce 120+ minutes in a calendar week',
      'weekly',
      'rocket',
      120,
      weeklyMap
    ),
  ];

  const monthlyBadges: AchievementBadge[] = [
    makeTimeBadge(
      'monthly-builder',
      'Monthly Builder',
      'Ship 120+ minutes in a calendar month',
      'monthly',
      'star',
      120,
      monthlyMap
    ),
    makeTimeBadge(
      'monthly-pro',
      'Monthly Pro',
      'Ship 300+ minutes in a calendar month',
      'monthly',
      'sparkles',
      300,
      monthlyMap
    ),
    makeTimeBadge(
      'monthly-legend',
      'Monthly Legend',
      'Ship 600+ minutes in a calendar month',
      'monthly',
      'crown',
      600,
      monthlyMap
    ),
  ];

  const firstHourBadge: AchievementBadge = {
    id: 'first-hour-shipped',
    title: 'First Hour Shipped',
    description: 'Reach 60+ total logged minutes all-time',
    category: 'all_time',
    iconKey: 'clock',
    unlocked: totalLoggedSeconds >= 3600,
    unlockedDate: firstHourUnlockDate,
    currentValue: totalLoggedSeconds,
    targetValue: 3600,
    unit: 'seconds',
    progressPercent: clampPct(totalLoggedSeconds, 3600),
    progressLabel: `${formatMilestoneMinutesClock(Math.min(totalLoggedSeconds, 3600))} / 60:00`,
  };

  const ironStreakBadge: AchievementBadge = {
    id: 'seven-day-iron-streak',
    title: '7-Day Iron Streak',
    description: 'Log episodes for 7 consecutive days',
    category: 'all_time',
    iconKey: 'shield',
    unlocked: longestStreak >= 7,
    unlockedDate: sevenDayUnlockDate,
    currentValue: longestStreak,
    targetValue: 7,
    unit: 'days',
    progressPercent: clampPct(longestStreak, 7),
    progressLabel: `${Math.min(longestStreak, 7)} / 7 days`,
  };

  const zeroReworkBadge: AchievementBadge = {
    id: 'zero-rework-week',
    title: 'Zero-Rework Week',
    description: '5+ episodes in a week with zero corrections',
    category: 'all_time',
    iconKey: 'check',
    unlocked: zeroReworkUnlockDate !== null,
    unlockedDate: zeroReworkUnlockDate,
    currentValue: bestCleanWeekEps,
    targetValue: 5,
    unit: 'episodes',
    progressPercent: clampPct(bestCleanWeekEps, 5),
    progressLabel: `${Math.min(bestCleanWeekEps, 5)} / 5 clean eps`,
  };

  const allTimeBadges: AchievementBadge[] = [
    firstHourBadge,
    ironStreakBadge,
    zeroReworkBadge,
  ];

  const badges = [
    ...dailyBadges,
    ...weeklyBadges,
    ...monthlyBadges,
    ...allTimeBadges,
  ];

  const unlockedBadges = badges.filter((b) => b.unlocked);
  const recentUnlocked = [...unlockedBadges]
    .sort((a, b) => {
      const dateCmp = (b.unlockedDate ?? '').localeCompare(a.unlockedDate ?? '');
      if (dateCmp !== 0) return dateCmp;
      return b.targetValue - a.targetValue;
    })
    .slice(0, 4);

  // Pick the most motivating Next Milestone Progress Bar target
  const nextMilestone = resolveNextMilestone(
    badges,
    todaySeconds,
    thisWeekSeconds,
    thisMonthSeconds
  );

  return {
    badges,
    grouped: {
      daily: dailyBadges,
      weekly: weeklyBadges,
      monthly: monthlyBadges,
      all_time: allTimeBadges,
    },
    unlockedCount: unlockedBadges.length,
    totalCount: badges.length,
    recentUnlocked,
    totalLoggedSeconds,
    creatorTier: resolveCreatorTier(totalLoggedSeconds, unlockedBadges.length),
    nextMilestone,
  };
}

function resolveNextMilestone(
  badges: AchievementBadge[],
  todaySeconds: number,
  thisWeekSeconds: number,
  thisMonthSeconds: number
): NextMilestoneSummary {
  const locked = badges.filter((b) => !b.unlocked);
  if (locked.length === 0) {
    return {
      badge: null,
      progressPercent: 100,
      headline: 'All 12 Creator Milestones Unlocked',
      shortProgress: '12 / 12',
      allUnlocked: true,
    };
  }

  // Evaluate live current-period progress for each locked badge so the bar feels alive
  const scored = locked.map((badge, orderIdx) => {
    let liveValue = badge.currentValue;
    let suffix = '';

    if (badge.category === 'daily') {
      liveValue = todaySeconds > 0 ? todaySeconds : badge.currentValue;
      suffix = todaySeconds > 0 ? 'today' : 'best day';
    } else if (badge.category === 'weekly') {
      liveValue = thisWeekSeconds > 0 ? thisWeekSeconds : badge.currentValue;
      suffix = thisWeekSeconds > 0 ? 'this week' : 'best week';
    } else if (badge.category === 'monthly') {
      liveValue = thisMonthSeconds > 0 ? thisMonthSeconds : badge.currentValue;
      suffix = thisMonthSeconds > 0 ? 'this month' : 'best month';
    } else if (badge.unit === 'seconds') {
      suffix = 'all-time';
    }

    const pct = clampPct(liveValue, badge.targetValue);
    return { badge, liveValue, suffix, pct, orderIdx };
  });

  // Prefer the locked badge with highest live progress (or earliest natural tier when tied)
  scored.sort((a, b) => {
    if (b.pct !== a.pct) return b.pct - a.pct;
    return a.orderIdx - b.orderIdx;
  });

  const best = scored[0];
  let progressText: string;
  let headline: string;

  if (best.badge.unit === 'seconds') {
    const cur = formatMilestoneMinutesClock(Math.min(best.liveValue, best.badge.targetValue));
    const tgt = formatMilestoneMinutesClock(best.badge.targetValue);
    progressText = `${cur} / ${tgt}`;
    headline = `${cur} / ${tgt} mins ${best.suffix} → ${best.badge.title}`;
  } else if (best.badge.unit === 'days') {
    progressText = `${best.liveValue} / ${best.badge.targetValue} days`;
    headline = `${progressText} streak → ${best.badge.title}`;
  } else {
    progressText = `${best.liveValue} / ${best.badge.targetValue} clean eps`;
    headline = `${progressText} in a week → ${best.badge.title}`;
  }

  return {
    badge: best.badge,
    progressPercent: best.pct,
    headline,
    shortProgress: progressText,
    allUnlocked: false,
  };
}

export function formatTotalLoggedCompact(totalSeconds: number): string {
  return formatDurationClock(totalSeconds);
}
