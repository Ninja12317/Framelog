import {
  DEFAULT_SETTINGS,
  type BillingRateConfig,
  type UserProfileSettings,
  type WorkLog,
} from '../types/workLog';
import { calculateAchievements } from './achievements';
import {
  calculateWalletSummary,
  formatCurrency,
  normalizeBillingRateConfig,
} from './earningsUtils';
import { computeEfficiencyAnalytics } from './efficiencyAnalytics';
import { getIstDateIso } from './episodeUtils';
import {
  calculateDaySummary,
  calculateMonthlySummary,
  filterLogsByInsightsPeriod,
  formatDurationClock,
  getBrandBreakdown,
  parseLocalIsoDate,
} from './metrics';

export interface CompactAssistantEpisode {
  n: string;
  m: number;
  s: number;
}

export interface CompactAssistantLog {
  d: string;
  b: string;
  s: string;
  eps: CompactAssistantEpisode[];
  cr?: string;
  cor?: string;
  xcor?: string;
  note?: string;
}

export interface AssistantContextSnapshot {
  profile: {
    displayName: string;
    email: string;
    todayIstIso: string;
    creatorTier: string;
    lifetimeClock: string;
    lifetimeMinutes: number;
    todayMinutes: number;
    thisWeekMinutes: number;
    thisMonthMinutes: number;
    dailyStreak: number;
    monthlyGoalMinutes: number;
    dailyTargetMinutes: number;
  };
  wallet: {
    rateConfigured: boolean;
    currency: string;
    pricingMode: string;
    baseRate: number;
    brandOverrides: Record<string, number>;
    todayEarnings: string | null;
    thisWeekEarnings: string | null;
    thisMonthEarnings: string | null;
    allTimeEarnings: string | null;
    byBrandThisMonth: Array<{
      brand: string;
      earnings: string;
      minutes: number;
      episodes: number;
      appliedRate: number;
    }>;
    byBrandAllTime: Array<{
      brand: string;
      earnings: string;
      minutes: number;
      episodes: number;
      appliedRate: number;
    }>;
  };
  achievements: {
    unlockedCount: number;
    totalCount: number;
    unlockedTitles: string[];
    activeProgress: Array<{
      title: string;
      category: string;
      unlocked: boolean;
      progressLabel: string;
      progressPercent: number;
    }>;
    nextMilestone: {
      headline: string;
      progressPercent: number;
      shortProgress: string;
      allUnlocked: boolean;
    };
  };
  analytics: {
    totalLogsCount: number;
    includedLogsCount: number;
    firstPassEfficiencyPct: number;
    reworkPct: number;
    brandStats: Array<{
      brand: string;
      episodeCount: number;
      totalClock: string;
      totalMinutes: number;
      creationsCount: number;
      correctionsCount: number;
      extraCorrectionsCount: number;
      firstPassPct: number;
      reworkPct: number;
      isHighRework: boolean;
    }>;
    showStats: Array<{
      brand: string;
      show: string;
      episodeCount: number;
      totalClock: string;
      firstPassPct: number;
      reworkPct: number;
    }>;
  };
  recentLogs: CompactAssistantLog[];
  appGuide: Record<string, string>;
}

const MAX_RECENT_LOGS = 150;

const FRAMELOG_APP_GUIDE: Record<string, string> = {
  fastInput:
    'Log tab -> Fast Input button opens Video Auto-Read (local MP4/MOV duration reader, 0 MB uploaded), Hold-to-Speak (EN/Hinglish voice log), Quick Paste (WhatsApp/notes parser), Screenshot-to-Log (multimodal vision when AI Assist is ON), and Recent Shows / Clone Yesterday Setup.',
  tapPad:
    'Log tab -> Episodes & Durations header has the hidden Tap Pad toggle for 1-tap presets (1:30, 2:00, 2:30, 3:00), -10s/+10s nudges, and quick Creations/Corrections counters.',
  walletAndInvoices:
    'Profile -> Wallet & Earnings sets currency, pricing mode (Per Minute / Per Second / Per Episode), base rate, and brand overrides. Profile -> Invoice Generator exports PDF, Excel, CSV, or WhatsApp billing summaries.',
  badges:
    'Profile -> Achievement Badges & Milestones shows 12 3D hardware medallions across Daily (resets 12:00 AM IST), Weekly (resets Mon 12:00 AM IST), Monthly (resets 1st 12:00 AM IST), and All-Time cycles.',
  insights:
    'Insights tab tracks Monthly Goal Pace, 90-day Heatmap, Daily Output bar chart, Platform Donut, First-Pass Efficiency & Rework Ratio, Top Shows Leaderboard, and on-demand AI Studio Coach.',
  whatsapp:
    'Dashboard and History provide 1-tap Copy Update / Copy Day, Preview & Share on WhatsApp, and AI Polish (Studio Crisp, Client Formal, Extra-Correction Note) when AI Assist is ON.',
  settingsAndVault:
    'Profile & Settings controls AI Assist master toggle, Theme (Dark/Light), Reduce Motion, Push Notifications / Daily Streak Reminder / Creator Nudges, and previews Secret Vault (Coming Soon).',
};

function clipNote(value: string | undefined, maxLen = 140): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.length > maxLen ? `${trimmed.slice(0, maxLen - 1)}…` : trimmed;
}

export function buildAssistantContextSnapshot(params: {
  logs?: WorkLog[] | null;
  settings?: UserProfileSettings | null;
  rateConfig?: BillingRateConfig | null;
  dailyStreak?: number;
  userEmail?: string;
  todayIso?: string;
}): AssistantContextSnapshot {
  const safeLogs = Array.isArray(params?.logs) ? params.logs.filter(Boolean) : [];
  const safeSettings = params?.settings ?? DEFAULT_SETTINGS;
  const safeRateConfig = normalizeBillingRateConfig(params?.rateConfig);
  const safeStreak =
    typeof params?.dailyStreak === 'number' && Number.isFinite(params.dailyStreak)
      ? Math.max(0, Math.floor(params.dailyStreak))
      : 0;
  const userEmail = params?.userEmail;
  const safeTodayIso =
    typeof params?.todayIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(params.todayIso)
      ? params.todayIso
      : getIstDateIso();

  const todayDate = parseLocalIsoDate(safeTodayIso);
  const todaySummary = calculateDaySummary(safeLogs, safeTodayIso);
  const weekLogs = filterLogsByInsightsPeriod(safeLogs, 'this_week', safeTodayIso);
  const weekSeconds = weekLogs.reduce(
    (sum, l) => sum + Math.max(0, l?.totalDurationSeconds || 0),
    0
  );
  const monthlySummary = calculateMonthlySummary(
    safeLogs,
    todayDate.getFullYear(),
    todayDate.getMonth(),
    safeSettings.monthlyGoalMinutes ?? DEFAULT_SETTINGS.monthlyGoalMinutes
  );

  const achievements = calculateAchievements(safeLogs, safeTodayIso);
  const wallet = calculateWalletSummary(safeLogs, safeRateConfig, safeTodayIso);
  const efficiency = computeEfficiencyAnalytics(safeLogs);
  const brandDurations = getBrandBreakdown(safeLogs);

  const brandDurationMap = new Map(
    brandDurations.map((item) => [(item?.brand ?? '').toLowerCase(), item])
  );

  const brandStats = (efficiency?.byBrand ?? []).map((eff) => {
    const dur = brandDurationMap.get((eff?.brand ?? '').toLowerCase());
    const totalSeconds = dur?.totalSeconds ?? 0;
    return {
      brand: eff.brand,
      episodeCount: dur?.episodeCount ?? 0,
      totalClock: formatDurationClock(totalSeconds),
      totalMinutes: Math.round(totalSeconds / 60),
      creationsCount: eff.creationsCount,
      correctionsCount: eff.correctionsCount,
      extraCorrectionsCount: eff.extraCorrectionsCount,
      firstPassPct: eff.firstPassPct,
      reworkPct: eff.reworkPct,
      isHighRework: eff.isHighRework,
    };
  });

  // Compute show durations keyed by lowercase brand::show
  const showDurationMap = new Map<
    string,
    { totalSeconds: number; episodeCount: number }
  >();
  for (const log of safeLogs) {
    const b = (log?.brand?.trim() || 'Other').toLowerCase();
    const s = (log?.show?.trim() || 'Untitled Show').toLowerCase();
    const key = `${b}::${s}`;
    const prev = showDurationMap.get(key) ?? { totalSeconds: 0, episodeCount: 0 };
    prev.totalSeconds += Math.max(0, log?.totalDurationSeconds || 0);
    prev.episodeCount += Array.isArray(log?.episodes) ? log.episodes.length : 0;
    showDurationMap.set(key, prev);
  }

  const showStats = (efficiency?.byShow ?? []).slice(0, 20).map((eff) => {
    const dur = showDurationMap.get(eff.key);
    return {
      brand: eff.brand,
      show: eff.show || eff.label,
      episodeCount: dur?.episodeCount ?? 0,
      totalClock: formatDurationClock(dur?.totalSeconds ?? 0),
      firstPassPct: eff.firstPassPct,
      reworkPct: eff.reworkPct,
    };
  });

  const sortedLogs = [...safeLogs].sort((a, b) =>
    (b?.date ?? '') !== (a?.date ?? '')
      ? (b?.date ?? '').localeCompare(a?.date ?? '')
      : (b?.createdAt || 0) - (a?.createdAt || 0)
  );

  const recentLogs: CompactAssistantLog[] = sortedLogs
    .slice(0, MAX_RECENT_LOGS)
    .map((log) => {
      const cr = clipNote(log?.creations);
      const cor = clipNote(log?.corrections);
      const xcor = clipNote(log?.extraCorrections);
      const note = clipNote(log?.description, 160);
      return {
        d: log?.date || safeTodayIso,
        b: log?.brand || 'Other',
        s: log?.show || 'Untitled Show',
        eps: Array.isArray(log?.episodes)
          ? log.episodes.map((ep) => ({
              n: ep?.episodeNo || 'Ep',
              m: Number(ep?.durationMin ?? 0) || 0,
              s: Number(ep?.durationSec ?? 0) || 0,
            }))
          : [],
        ...(cr ? { cr } : {}),
        ...(cor ? { cor } : {}),
        ...(xcor ? { xcor } : {}),
        ...(note ? { note } : {}),
      };
    });

  return {
    profile: {
      displayName: safeSettings.displayName || 'Creator',
      email: userEmail || safeSettings.email || '',
      todayIstIso: safeTodayIso,
      creatorTier: achievements.creatorTier,
      lifetimeClock: formatDurationClock(achievements.totalLoggedSeconds),
      lifetimeMinutes: Math.round(achievements.totalLoggedSeconds / 60),
      todayMinutes: Math.round(todaySummary.totalSeconds / 60),
      thisWeekMinutes: Math.round(weekSeconds / 60),
      thisMonthMinutes: Math.round(monthlySummary.totalSeconds / 60),
      dailyStreak: safeStreak,
      monthlyGoalMinutes: safeSettings.monthlyGoalMinutes ?? DEFAULT_SETTINGS.monthlyGoalMinutes,
      dailyTargetMinutes: safeSettings.dailyTargetMinutes ?? DEFAULT_SETTINGS.dailyTargetMinutes,
    },
    wallet: {
      rateConfigured: wallet.hasRate,
      currency: safeRateConfig.currency,
      pricingMode: safeRateConfig.pricingMode,
      baseRate: safeRateConfig.baseRate,
      brandOverrides: safeRateConfig.brandOverrides,
      todayEarnings: wallet.hasRate
        ? formatCurrency(wallet.todayEarnings, safeRateConfig.currency)
        : null,
      thisWeekEarnings: wallet.hasRate
        ? formatCurrency(wallet.thisWeekEarnings, safeRateConfig.currency)
        : null,
      thisMonthEarnings: wallet.hasRate
        ? formatCurrency(wallet.thisMonthEarnings, safeRateConfig.currency)
        : null,
      allTimeEarnings: wallet.hasRate
        ? formatCurrency(wallet.allTimeEarnings, safeRateConfig.currency)
        : null,
      byBrandThisMonth: (wallet.byBrandThisMonth ?? []).map((b) => ({
        brand: b.brand,
        earnings: formatCurrency(b.earnings, safeRateConfig.currency),
        minutes: Math.round(b.totalSeconds / 60),
        episodes: b.episodeCount,
        appliedRate: b.appliedRate,
      })),
      byBrandAllTime: (wallet.byBrandAllTime ?? []).map((b) => ({
        brand: b.brand,
        earnings: formatCurrency(b.earnings, safeRateConfig.currency),
        minutes: Math.round(b.totalSeconds / 60),
        episodes: b.episodeCount,
        appliedRate: b.appliedRate,
      })),
    },
    achievements: {
      unlockedCount: achievements.unlockedCount,
      totalCount: achievements.totalCount,
      unlockedTitles: (achievements.badges ?? [])
        .filter((b) => b.unlocked)
        .map((b) => b.title),
      activeProgress: (achievements.badges ?? [])
        .filter((b) => b.category !== 'all_time' || !b.unlocked)
        .map((b) => ({
          title: b.title,
          category: b.category,
          unlocked: b.unlocked,
          progressLabel: b.progressLabel,
          progressPercent: b.progressPercent,
        })),
      nextMilestone: {
        headline: achievements.nextMilestone?.headline ?? '',
        progressPercent: achievements.nextMilestone?.progressPercent ?? 0,
        shortProgress: achievements.nextMilestone?.shortProgress ?? '',
        allUnlocked: Boolean(achievements.nextMilestone?.allUnlocked),
      },
    },
    analytics: {
      totalLogsCount: safeLogs.length,
      includedLogsCount: recentLogs.length,
      firstPassEfficiencyPct: efficiency?.overall?.firstPassPct ?? 100,
      reworkPct: efficiency?.overall?.reworkPct ?? 0,
      brandStats,
      showStats,
    },
    recentLogs,
    appGuide: FRAMELOG_APP_GUIDE,
  };
}
