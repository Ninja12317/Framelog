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
export type AchievementResetCycle = 'daily' | 'weekly' | 'monthly' | 'all_time';

export type AchievementBadgeId =
  | 'daily-warmup'
  | 'daily-sprinter'
  | 'studio-marathon'
  | 'weekly-rhythm'
  | 'weekly-60m-club'
  | 'weekly-powerhouse'
  | 'monthly-builder'
  | 'monthly-pro'
  | 'monthly-legend'
  | 'first-hour-shipped'
  | 'seven-day-iron-streak'
  | 'zero-rework-week';

export interface AchievementBadge {
  id: AchievementBadgeId;
  title: string;
  description: string;
  category: AchievementCategory;
  resetCycle: AchievementResetCycle;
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
  lastEarnedDate: string | null;
  timesEarned: number;
  currentValue: number; // active cycle seconds, days, or episodes depending on unit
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

function safeSeconds(value: number | undefined | null): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return 0;
  return Math.floor(value);
}

/**
 * Returns the ISO week Monday date (YYYY-MM-DD) for the Mon–Sun week containing `dateIso`.
 * Auto-resets every Monday 12:00 AM IST.
 */
export function getIsoWeekStartIso(dateIso: string): string {
  const d = parseLocalIsoDate(dateIso);
  const dow = d.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const offsetToMonday = dow === 0 ? -6 : 1 - dow;
  return shiftIsoDays(dateIso, offsetToMonday);
}

/**
 * Backwards-compatible alias pointing to ISO Mon–Sun week start.
 */
export function getWeekStartIso(dateIso: string): string {
  return getIsoWeekStartIso(dateIso);
}

/**
 * Formats seconds as MM:SS for minute-based milestones (even above 60m, e.g. "60:00", "120:00")
 * so progress displays match creator expectations cleanly (e.g., "42:15 / 60:00").
 */
export function formatMilestoneMinutesClock(totalSeconds: number): string {
  const safe = safeSeconds(totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function clampPct(current: number, target: number): number {
  if (!Number.isFinite(target) || target <= 0) return 100;
  if (!Number.isFinite(current) || current <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((current / target) * 100)));
}

function resolveCreatorTier(totalSeconds: number, lifetimeEarnedCount: number): string {
  const totalMins = safeSeconds(totalSeconds) / 60;
  if (lifetimeEarnedCount >= 10 || totalMins >= 600) return 'Studio Legend';
  if (lifetimeEarnedCount >= 7 || totalMins >= 300) return 'Master Producer';
  if (lifetimeEarnedCount >= 4 || totalMins >= 120) return 'Episodic Pro';
  if (lifetimeEarnedCount >= 2 || totalMins >= 30) return 'Rising Creator';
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
 * Pure client-side achievement & milestone engine using strict IST (Asia/Kolkata) recurring cycles:
 * - Daily badges evaluate ONLY todayIstIso (reset daily 12:00 AM IST).
 * - Weekly badges (including Zero-Rework Week) evaluate ONLY current ISO week Mon–Sun (reset Monday 12:00 AM IST).
 * - Monthly badges evaluate ONLY current calendar month (reset 1st of month 12:00 AM IST).
 * - All-Time badges (First Hour Shipped, 7-Day Iron Streak) remain permanently unlocked once achieved.
 * - Recurring badges also track `timesEarned` across all historical logs.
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
  const chronological = [...logs]
    .filter((l) => Boolean(l && typeof l.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(l.date)))
    .sort((a, b) =>
      a.date !== b.date ? a.date.localeCompare(b.date) : (a.createdAt || 0) - (b.createdAt || 0)
    );

  for (const log of chronological) {
    const secs = safeSeconds(log.totalDurationSeconds);
    const eps = Array.isArray(log.episodes) ? log.episodes.length : 0;
    const rework = countWorkUnits(log.corrections) + countWorkUnits(log.extraCorrections);
    totalLoggedSeconds += secs;

    // Daily bucket (YYYY-MM-DD)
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

    // Weekly bucket (Strict ISO Mon–Sun)
    const weekKey = getIsoWeekStartIso(log.date);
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

  const currentIsoWeekKey = getIsoWeekStartIso(todayIstIso);
  const currentMonthKey = todayIstIso.slice(0, 7);

  const todayBucket = dailyMap.get(todayIstIso);
  const currentWeekBucket = weeklyMap.get(currentIsoWeekKey);
  const currentMonthBucket = monthlyMap.get(currentMonthKey);

  const todaySeconds = todayBucket?.totalSeconds ?? 0;
  const thisWeekSeconds = currentWeekBucket?.totalSeconds ?? 0;
  const thisMonthSeconds = currentMonthBucket?.totalSeconds ?? 0;

  // Evaluates active period ONLY for unlock/progress, while counting historical `timesEarned`
  const evalRecurringTimeBucket = (
    map: Map<string, PeriodBucket>,
    activeBucket: PeriodBucket | undefined,
    targetSeconds: number
  ): {
    unlocked: boolean;
    unlockedDate: string | null;
    lastEarnedDate: string | null;
    timesEarned: number;
    activeSeconds: number;
  } => {
    const activeSeconds = activeBucket?.totalSeconds ?? 0;
    const unlocked = activeSeconds >= targetSeconds;
    const unlockedDate = unlocked && activeBucket ? activeBucket.latestDate : null;

    let timesEarned = 0;
    let lastEarnedDate: string | null = null;
    for (const bucket of map.values()) {
      if (bucket.totalSeconds >= targetSeconds) {
        timesEarned += 1;
        if (!lastEarnedDate || bucket.latestDate > lastEarnedDate) {
          lastEarnedDate = bucket.latestDate;
        }
      }
    }

    return {
      unlocked,
      unlockedDate,
      lastEarnedDate,
      timesEarned,
      activeSeconds,
    };
  };

  // All-time First Hour Shipped (permanent)
  let cumulativeSecs = 0;
  let firstHourUnlockDate: string | null = null;
  for (const log of chronological) {
    cumulativeSecs += safeSeconds(log.totalDurationSeconds);
    if (!firstHourUnlockDate && cumulativeSecs >= 3600) {
      firstHourUnlockDate = log.date;
    }
  }

  // All-time 7-Day Iron Streak (permanent)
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
        if (run >= 7 && !sevenDayUnlockDate) {
          sevenDayUnlockDate = uniqueDates[i];
        }
      } else {
        run = 1;
      }
    }
  }

  // Zero-Rework Week: Strict ISO Mon–Sun recurring cycle (5+ eps in current ISO week with 0 rework)
  const currentWeekCleanEps =
    currentWeekBucket && currentWeekBucket.reworkUnits === 0
      ? currentWeekBucket.episodeCount
      : 0;
  const zeroReworkUnlocked = currentWeekCleanEps >= 5;
  const zeroReworkUnlockedDate =
    zeroReworkUnlocked && currentWeekBucket ? currentWeekBucket.latestDate : null;

  let zeroReworkTimesEarned = 0;
  let zeroReworkLastEarnedDate: string | null = null;
  for (const week of weeklyMap.values()) {
    if (week.reworkUnits === 0 && week.episodeCount >= 5) {
      zeroReworkTimesEarned += 1;
      if (!zeroReworkLastEarnedDate || week.latestDate > zeroReworkLastEarnedDate) {
        zeroReworkLastEarnedDate = week.latestDate;
      }
    }
  }

  const makeRecurringTimeBadge = (
    id: AchievementBadgeId,
    title: string,
    description: string,
    category: AchievementCategory,
    resetCycle: AchievementResetCycle,
    iconKey: AchievementBadge['iconKey'],
    targetMinutes: number,
    map: Map<string, PeriodBucket>,
    activeBucket: PeriodBucket | undefined
  ): AchievementBadge => {
    const targetSeconds = targetMinutes * 60;
    const res = evalRecurringTimeBucket(map, activeBucket, targetSeconds);
    return {
      id,
      title,
      description,
      category,
      resetCycle,
      iconKey,
      unlocked: res.unlocked,
      unlockedDate: res.unlockedDate,
      lastEarnedDate: res.lastEarnedDate,
      timesEarned: res.timesEarned,
      currentValue: res.activeSeconds,
      targetValue: targetSeconds,
      unit: 'seconds',
      progressPercent: clampPct(res.activeSeconds, targetSeconds),
      progressLabel: `${formatMilestoneMinutesClock(
        Math.min(res.activeSeconds, targetSeconds)
      )} / ${formatMilestoneMinutesClock(targetSeconds)}`,
    };
  };

  const dailyBadges: AchievementBadge[] = [
    makeRecurringTimeBadge(
      'daily-warmup',
      'Daily Warmup',
      'Log 5+ minutes today (resets 12 AM IST)',
      'daily',
      'daily',
      'flame',
      5,
      dailyMap,
      todayBucket
    ),
    makeRecurringTimeBadge(
      'daily-sprinter',
      'Daily Sprinter',
      'Log 15+ minutes today (resets 12 AM IST)',
      'daily',
      'daily',
      'zap',
      15,
      dailyMap,
      todayBucket
    ),
    makeRecurringTimeBadge(
      'studio-marathon',
      'Studio Marathon',
      'Log 30+ minutes today (resets 12 AM IST)',
      'daily',
      'daily',
      'trophy',
      30,
      dailyMap,
      todayBucket
    ),
  ];

  const weeklyBadges: AchievementBadge[] = [
    makeRecurringTimeBadge(
      'weekly-rhythm',
      'Weekly Rhythm',
      'Produce 30+ mins this week (Mon–Sun IST)',
      'weekly',
      'weekly',
      'calendar',
      30,
      weeklyMap,
      currentWeekBucket
    ),
    makeRecurringTimeBadge(
      'weekly-60m-club',
      'Weekly 60m Club',
      'Produce 60+ mins this week (Mon–Sun IST)',
      'weekly',
      'weekly',
      'award',
      60,
      weeklyMap,
      currentWeekBucket
    ),
    makeRecurringTimeBadge(
      'weekly-powerhouse',
      'Weekly Powerhouse',
      'Produce 120+ mins this week (Mon–Sun IST)',
      'weekly',
      'weekly',
      'rocket',
      120,
      weeklyMap,
      currentWeekBucket
    ),
  ];

  const monthlyBadges: AchievementBadge[] = [
    makeRecurringTimeBadge(
      'monthly-builder',
      'Monthly Builder',
      'Ship 120+ mins this month (resets 1st IST)',
      'monthly',
      'monthly',
      'star',
      120,
      monthlyMap,
      currentMonthBucket
    ),
    makeRecurringTimeBadge(
      'monthly-pro',
      'Monthly Pro',
      'Ship 300+ mins this month (resets 1st IST)',
      'monthly',
      'monthly',
      'sparkles',
      300,
      monthlyMap,
      currentMonthBucket
    ),
    makeRecurringTimeBadge(
      'monthly-legend',
      'Monthly Legend',
      'Ship 600+ mins this month (resets 1st IST)',
      'monthly',
      'monthly',
      'crown',
      600,
      monthlyMap,
      currentMonthBucket
    ),
  ];

  const firstHourUnlocked = totalLoggedSeconds >= 3600;
  const firstHourBadge: AchievementBadge = {
    id: 'first-hour-shipped',
    title: 'First Hour Shipped',
    description: 'Reach 60+ total logged minutes all-time',
    category: 'all_time',
    resetCycle: 'all_time',
    iconKey: 'clock',
    unlocked: firstHourUnlocked,
    unlockedDate: firstHourUnlockDate,
    lastEarnedDate: firstHourUnlockDate,
    timesEarned: firstHourUnlocked ? 1 : 0,
    currentValue: totalLoggedSeconds,
    targetValue: 3600,
    unit: 'seconds',
    progressPercent: clampPct(totalLoggedSeconds, 3600),
    progressLabel: `${formatMilestoneMinutesClock(Math.min(totalLoggedSeconds, 3600))} / 60:00`,
  };

  const ironStreakUnlocked = longestStreak >= 7;
  const ironStreakBadge: AchievementBadge = {
    id: 'seven-day-iron-streak',
    title: '7-Day Iron Streak',
    description: 'Log episodes for 7 consecutive days all-time',
    category: 'all_time',
    resetCycle: 'all_time',
    iconKey: 'shield',
    unlocked: ironStreakUnlocked,
    unlockedDate: sevenDayUnlockDate,
    lastEarnedDate: sevenDayUnlockDate,
    timesEarned: ironStreakUnlocked ? 1 : 0,
    currentValue: longestStreak,
    targetValue: 7,
    unit: 'days',
    progressPercent: clampPct(longestStreak, 7),
    progressLabel: `${Math.min(longestStreak, 7)} / 7 days`,
  };

  const zeroReworkBadge: AchievementBadge = {
    id: 'zero-rework-week',
    title: 'Zero-Rework Week',
    description: '5+ episodes this week (Mon–Sun IST) with 0 corrections',
    category: 'all_time',
    resetCycle: 'weekly',
    iconKey: 'check',
    unlocked: zeroReworkUnlocked,
    unlockedDate: zeroReworkUnlockedDate,
    lastEarnedDate: zeroReworkLastEarnedDate,
    timesEarned: zeroReworkTimesEarned,
    currentValue: currentWeekCleanEps,
    targetValue: 5,
    unit: 'episodes',
    progressPercent: clampPct(currentWeekCleanEps, 5),
    progressLabel: `${Math.min(currentWeekCleanEps, 5)} / 5 clean eps`,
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
  const lifetimeEarnedCount = badges.filter((b) => b.unlocked || b.timesEarned > 0).length;

  const recentUnlocked = [...unlockedBadges]
    .sort((a, b) => {
      const dateCmp = (b.unlockedDate ?? '').localeCompare(a.unlockedDate ?? '');
      if (dateCmp !== 0) return dateCmp;
      return b.targetValue - a.targetValue;
    })
    .slice(0, 4);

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
    creatorTier: resolveCreatorTier(totalLoggedSeconds, lifetimeEarnedCount),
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

  const scored = locked.map((badge, orderIdx) => {
    let liveValue = badge.currentValue;
    let suffix = '';

    if (badge.resetCycle === 'daily') {
      liveValue = todaySeconds;
      suffix = 'today';
    } else if (badge.resetCycle === 'weekly' && badge.unit === 'seconds') {
      liveValue = thisWeekSeconds;
      suffix = 'this week';
    } else if (badge.resetCycle === 'monthly') {
      liveValue = thisMonthSeconds;
      suffix = 'this month';
    } else if (badge.unit === 'seconds') {
      suffix = 'all-time';
    }

    const pct = clampPct(liveValue, badge.targetValue);
    return { badge, liveValue, suffix, pct, orderIdx };
  });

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
    headline = `${progressText} this week → ${best.badge.title}`;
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
  return formatDurationClock(safeSeconds(totalSeconds));
}
