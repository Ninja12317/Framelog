import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  Bell,
  CalendarDays,
  Check,
  Cpu,
  Edit3,
  Film,
  Flame,
  Loader2,
  Plus,
  RefreshCw,
  Target,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react';
import type {
  BillingRateConfig,
  DailyBarPoint,
  HeatmapDay,
  InsightsPeriod,
  ThemeMode,
  UserProfileSettings,
  WorkLog,
} from '../types/workLog';
import {
  buildActivityHeatmap,
  buildDailyOutputSeries,
  calculateFilteredSummary,
  calculateLongestStreak,
  calculateMonthlyPace,
  calculateMonthlySummary,
  filterLogsByInsightsPeriod,
  formatHeroDuration,
  formatReadableDate,
  formatShortDuration,
  getBrandBreakdown,
  getTopShowsBreakdown,
  parseLocalIsoDate,
} from '../utils/metrics';
import { computeEfficiencyAnalytics } from '../utils/efficiencyAnalytics';
import { calculateAchievements } from '../utils/achievements';
import {
  calculateWalletSummary,
  formatCurrency,
  readStoredRateConfig,
} from '../utils/earningsUtils';
import {
  formatCacheAgeLabel,
  generateInsightsCoach,
  readCachedInsightsCoach,
  writeCachedInsightsCoach,
  type InsightsCoachCacheEntry,
} from '../utils/subqClient';
import { useAiAssist } from '../hooks/useAiAssist';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { BrandLogo } from './BrandLogo';
import { SparkAccent } from './BrandIcons';
import { EfficiencyAnalyticsCard } from './EfficiencyAnalyticsCard';
import { OdometerNumber } from './OdometerNumber';

interface InsightsPageProps {
  logs: WorkLog[];
  settings: UserProfileSettings;
  rateConfig?: BillingRateConfig;
  userUid?: string;
  todayIso: string;
  monthLabel: string;
  dailyStreak: number;
  theme: ThemeMode;
  onUpdateTargets: (patch: { monthlyGoalMinutes: number; dailyTargetMinutes: number }) => Promise<void>;
  onNavigateLogWork: () => void;
  onOpenReminderSettings: () => void;
}

const PERIOD_OPTIONS: Array<{ id: InsightsPeriod; label: string }> = [
  { id: 'this_month', label: 'This Month' },
  { id: 'last_30_days', label: 'Last 30 Days' },
  { id: 'this_week', label: 'This Week' },
  { id: 'all', label: 'All Time' },
];

const DONUT_COLORS_DARK = ['#E5F73B', '#A3B81B', '#71717A', '#52525B', '#3F3F46', '#D4D4D8'];
const DONUT_COLORS_LIGHT = ['#111114', '#A4B800', '#52525B', '#71717A', '#A1A1AA', '#D4D4D8'];

const HEATMAP_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getHeatmapCellClass(day: HeatmapDay): string {
  if (day.isFuture) {
    return 'bg-transparent border border-dashed border-zinc-200/70 dark:border-white/[0.05]';
  }
  switch (day.level) {
    case 0:
      return 'bg-zinc-200/75 dark:bg-white/[0.05] border border-transparent';
    case 1:
      return 'bg-[#E5F73B]/35 dark:bg-[#E5F73B]/25 border border-[#C6D91D]/40 dark:border-[#E5F73B]/30';
    case 2:
      return 'bg-[#E5F73B]/60 dark:bg-[#E5F73B]/50 border border-[#B5C814]/50 dark:border-[#E5F73B]/50';
    case 3:
      return 'bg-[#D2E61E] dark:bg-[#E5F73B]/80 border border-[#A6B90C]/60 dark:border-[#E5F73B]/80';
    case 4:
      return 'bg-[#B4C900] dark:bg-[#E5F73B] border border-[#8E9F00] dark:border-[#E5F73B] shadow-[0_0_8px_rgba(229,247,59,0.35)]';
  }
}

interface BrandBreakdownItem {
  brand: string;
  totalSeconds: number;
  episodeCount: number;
  sharePercent: number;
}

const DailyOutputChartCard = React.memo<{
  dailySeries: DailyBarPoint[];
  totalSeconds: number;
  isDark: boolean;
}>(({ dailySeries, totalSeconds, isDark }) => (
  <section
    data-no-swipe="true"
    className="lg:col-span-7 fl-card p-5 sm:p-6 flex flex-col min-w-0"
  >
    <div className="flex items-center justify-between gap-3 mb-4">
      <div className="min-w-0">
        <h2 className="text-base font-bold text-zinc-950 dark:text-white">
          Daily Production Output
        </h2>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Minutes logged per day across selected period
        </p>
      </div>
      <span className="px-3 py-1 rounded-full fl-nested font-mono text-xs font-bold text-zinc-900 dark:text-[#E5F73B] tabular-nums shrink-0">
        {formatShortDuration(totalSeconds)}
      </span>
    </div>

    <div className="h-[250px] w-full min-w-0">
      {dailySeries.length === 0 || totalSeconds === 0 ? (
        <div className="h-full flex items-center justify-center text-xs text-zinc-500 dark:text-zinc-400">
          No output logged in this timeframe.
        </div>
      ) : (
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={dailySeries} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
            <CartesianGrid
              vertical={false}
              strokeDasharray="3 3"
              stroke={isDark ? 'rgba(255,255,255,0.07)' : 'rgba(17,17,20,0.08)'}
            />
            <XAxis
              dataKey="label"
              tick={{
                fill: isDark ? '#A1A1AA' : '#52525B',
                fontSize: 11,
                fontFamily: 'JetBrains Mono, monospace',
              }}
              axisLine={false}
              tickLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              tick={{
                fill: '#71717A',
                fontSize: 11,
                fontFamily: 'JetBrains Mono, monospace',
              }}
              axisLine={false}
              tickLine={false}
              unit="m"
            />
            <Tooltip
              cursor={{
                fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(17,17,20,0.04)',
              }}
              content={({ active, payload }) => {
                if (!active || !payload || payload.length === 0) return null;
                const pt = payload[0].payload as {
                  date: string;
                  totalSeconds: number;
                  episodeCount: number;
                };
                return (
                  <div className="rounded-2xl px-3.5 py-2.5 bg-[#111114] text-white border border-white/15 shadow-xl text-xs">
                    <p className="font-semibold text-zinc-300">{formatReadableDate(pt.date)}</p>
                    <p className="mt-1 font-mono font-bold text-[#E5F73B] tabular-nums">
                      {formatShortDuration(pt.totalSeconds)}
                    </p>
                    <p className="text-[11px] text-zinc-400 tabular-nums">
                      {pt.episodeCount} {pt.episodeCount === 1 ? 'episode' : 'episodes'}
                    </p>
                  </div>
                );
              }}
            />
            <Bar
              dataKey="minutes"
              fill={isDark ? '#E5F73B' : '#111114'}
              radius={[8, 8, 2, 2]}
              maxBarSize={28}
            />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  </section>
));

DailyOutputChartCard.displayName = 'DailyOutputChartCard';

const PlatformBreakdownCard = React.memo<{
  brandBreakdown: BrandBreakdownItem[];
  episodeCount: number;
  donutColors: string[];
}>(({ brandBreakdown, episodeCount, donutColors }) => (
  <section
    data-no-swipe="true"
    className="lg:col-span-5 fl-card p-5 sm:p-6 flex flex-col min-w-0"
  >
    <div className="mb-3">
      <h2 className="text-base font-bold text-zinc-950 dark:text-white">Platform Breakdown</h2>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        Hours, episode volume &amp; share by brand
      </p>
    </div>

    {brandBreakdown.length === 0 ? (
      <div className="flex-1 min-h-[220px] flex items-center justify-center text-xs text-zinc-500 dark:text-zinc-400">
        No platform activity in this timeframe.
      </div>
    ) : (
      <div className="flex-1 flex flex-col justify-between gap-4">
        <div className="h-[180px] w-full min-w-0 relative">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={brandBreakdown}
                dataKey="totalSeconds"
                nameKey="brand"
                cx="50%"
                cy="50%"
                innerRadius={52}
                outerRadius={78}
                paddingAngle={3}
                stroke="none"
              >
                {brandBreakdown.map((entry, idx) => (
                  <Cell key={entry.brand} fill={donutColors[idx % donutColors.length]} />
                ))}
              </Pie>
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const item = payload[0].payload as BrandBreakdownItem;
                  return (
                    <div className="rounded-2xl px-3.5 py-2 bg-[#111114] text-white border border-white/15 shadow-xl text-xs">
                      <p className="font-bold">{item.brand}</p>
                      <p className="font-mono text-[#E5F73B] font-bold tabular-nums mt-0.5">
                        {formatShortDuration(item.totalSeconds)} ({item.sharePercent}%)
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        {item.episodeCount} {item.episodeCount === 1 ? 'episode' : 'episodes'}
                      </p>
                    </div>
                  );
                }}
              />
            </PieChart>
          </ResponsiveContainer>

          {/* Center Donut Readout */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-mono text-lg font-extrabold text-zinc-950 dark:text-white tabular-nums">
              {episodeCount}
            </span>
            <span className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
              {episodeCount === 1 ? 'EPISODE' : 'EPISODES'}
            </span>
          </div>
        </div>

        {/* Platform Share Bars */}
        <div className="space-y-2.5">
          {brandBreakdown.slice(0, 5).map((item, idx) => (
            <div key={item.brand} className="space-y-1">
              <div className="flex items-center justify-between text-xs gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: donutColors[idx % donutColors.length] }}
                  />
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                    {item.brand}
                  </span>
                  <span className="text-[11px] text-zinc-500 tabular-nums shrink-0">
                    {item.episodeCount} ep
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono tabular-nums shrink-0">
                  <span className="font-bold text-zinc-950 dark:text-white">
                    {formatShortDuration(item.totalSeconds)}
                  </span>
                  <span className="text-[11px] text-zinc-500 w-8 text-right">
                    {item.sharePercent}%
                  </span>
                </div>
              </div>
              <div className="h-1.5 w-full rounded-full bg-zinc-200/80 dark:bg-white/[0.06] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.max(4, item.sharePercent)}%`,
                    backgroundColor: donutColors[idx % donutColors.length],
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    )}
  </section>
));

PlatformBreakdownCard.displayName = 'PlatformBreakdownCard';

export const InsightsPage: React.FC<InsightsPageProps> = React.memo(({
  logs,
  settings,
  rateConfig,
  userUid,
  todayIso,
  monthLabel,
  dailyStreak,
  theme,
  onUpdateTargets,
  onNavigateLogWork,
  onOpenReminderSettings,
}) => {
  const { aiEnabled } = useAiAssist();
  const isOnline = useOnlineStatus();
  const coachUserKey = userUid || settings.email || 'default';

  const [period, setPeriod] = useState<InsightsPeriod>('this_month');
  const [editingTargets, setEditingTargets] = useState(false);
  const [goalHoursInput, setGoalHoursInput] = useState(
    String(Math.round((settings.monthlyGoalMinutes / 60) * 10) / 10)
  );
  const [dailyTargetInput, setDailyTargetInput] = useState(String(settings.dailyTargetMinutes));
  const [savingTargets, setSavingTargets] = useState(false);
  const [selectedHeatmapDay, setSelectedHeatmapDay] = useState<HeatmapDay | null>(null);
  const [coachData, setCoachData] = useState<InsightsCoachCacheEntry | null>(() =>
    readCachedInsightsCoach(coachUserKey)
  );
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachError, setCoachError] = useState<string | null>(null);

  useEffect(() => {
    setCoachData(readCachedInsightsCoach(coachUserKey));
  }, [coachUserKey]);

  const periodLogs = useMemo(
    () => filterLogsByInsightsPeriod(logs, period, todayIso),
    [logs, period, todayIso]
  );

  const periodSummary = useMemo(() => calculateFilteredSummary(periodLogs), [periodLogs]);

  const pace = useMemo(
    () => calculateMonthlyPace(logs, todayIso, settings.monthlyGoalMinutes),
    [logs, todayIso, settings.monthlyGoalMinutes]
  );

  const longestStreak = useMemo(() => calculateLongestStreak(logs), [logs]);

  const heatmapDays = useMemo(() => buildActivityHeatmap(logs, todayIso, 13), [logs, todayIso]);

  const heatmapWeeks = useMemo(() => {
    const cols: HeatmapDay[][] = [];
    for (let i = 0; i < heatmapDays.length; i += 7) {
      cols.push(heatmapDays.slice(i, i + 7));
    }
    return cols;
  }, [heatmapDays]);

  const dailySeries = useMemo(
    () => buildDailyOutputSeries(logs, period, todayIso),
    [logs, period, todayIso]
  );

  const brandBreakdown = useMemo(() => getBrandBreakdown(periodLogs), [periodLogs]);
  const topShows = useMemo(() => getTopShowsBreakdown(periodLogs, 6), [periodLogs]);

  const avgPerActiveDaySec =
    periodSummary.activeDays > 0
      ? Math.round(periodSummary.totalSeconds / periodSummary.activeDays)
      : 0;

  const currentHero = formatHeroDuration(pace.currentSeconds);
  const progressClamped = Math.min(100, pace.goalPercent);
  const goalHoursVal = Number((pace.goalSeconds / 3600).toFixed(1));
  const remainingHoursVal = Number((pace.remainingSeconds / 3600).toFixed(1));
  const paceMinutesPerDay = Math.ceil(pace.dailyPaceNeededSeconds / 60);

  const isDark = theme === 'dark';
  const donutColors = isDark ? DONUT_COLORS_DARK : DONUT_COLORS_LIGHT;

  const handleGenerateStudioBrief = async () => {
    if (coachLoading || !aiEnabled) return;
    if (!isOnline) {
      setCoachError('Connect to the internet to generate your AI Studio Coach brief.');
      return;
    }

    setCoachError(null);
    setCoachLoading(true);
    try {
      const todayDate = parseLocalIsoDate(todayIso);
      const weekLogs = filterLogsByInsightsPeriod(logs, 'this_week', todayIso);
      const monthLogs = filterLogsByInsightsPeriod(logs, 'this_month', todayIso);
      const totalMinsThisWeek = Math.round(
        weekLogs.reduce((sum, l) => sum + Math.max(0, l.totalDurationSeconds), 0) / 60
      );
      const monthlySummary = calculateMonthlySummary(
        logs,
        todayDate.getFullYear(),
        todayDate.getMonth(),
        settings.monthlyGoalMinutes
      );
      const totalMinsThisMonth = Math.round(monthlySummary.totalSeconds / 60);
      const dailyAvgMins = Math.round(monthlySummary.avgDailySeconds / 60);

      const efficiencyScope = monthLogs.length > 0 ? monthLogs : logs;
      const efficiency = computeEfficiencyAnalytics(efficiencyScope);
      const topReworkBrands = efficiency.byBrand
        .filter((b) => b.reworkCount > 0)
        .slice(0, 3)
        .map((b) => ({
          brand: b.brand,
          reworkPct: b.reworkPct,
          reworkCount: b.reworkCount,
        }));

      const activeRateConfig = rateConfig ?? readStoredRateConfig();
      const wallet = calculateWalletSummary(logs, activeRateConfig, todayIso);
      const monthlyEarnings = wallet.hasRate
        ? formatCurrency(wallet.thisMonthEarnings, activeRateConfig.currency)
        : null;

      const achievements = calculateAchievements(logs, todayIso);

      const result = await generateInsightsCoach({
        totalMinsThisWeek,
        totalMinsThisMonth,
        firstPassEfficiencyPct: efficiency.overall.firstPassPct,
        topReworkBrands,
        dailyAvgMins,
        monthlyEarnings,
        nextMilestone: achievements.nextMilestone.headline,
      });

      const cached = writeCachedInsightsCoach(coachUserKey, result);
      setCoachData(cached);
    } catch (err) {
      setCoachError(
        err instanceof Error ? err.message : 'Could not generate AI Studio Coach brief.'
      );
    } finally {
      setCoachLoading(false);
    }
  };

  const openInlineTargetEdit = () => {
    setGoalHoursInput(String(Math.round((settings.monthlyGoalMinutes / 60) * 10) / 10));
    setDailyTargetInput(String(settings.dailyTargetMinutes));
    setEditingTargets(true);
  };

  const handleSaveInlineTargets = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedHours = Number.parseFloat(goalHoursInput);
    const safeMonthlyMin =
      Number.isFinite(parsedHours) && parsedHours >= 1
        ? Math.round(Math.min(500, parsedHours) * 60)
        : settings.monthlyGoalMinutes;

    const parsedDaily = Number.parseInt(dailyTargetInput, 10);
    const safeDailyMin =
      Number.isFinite(parsedDaily) && parsedDaily >= 5
        ? Math.min(720, parsedDaily)
        : settings.dailyTargetMinutes;

    setSavingTargets(true);
    try {
      await onUpdateTargets({
        monthlyGoalMinutes: safeMonthlyMin,
        dailyTargetMinutes: safeDailyMin,
      });
      setEditingTargets(false);
    } finally {
      setSavingTargets(false);
    }
  };

  return (
    <div className="space-y-6 pb-4">
      {/* Page Title & Period Toggle */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-tight text-zinc-950 dark:text-white">
            Insights &amp;{' '}
            <span className="relative inline-block">
              Goals
              <SparkAccent className="w-6 h-5 absolute -top-3.5 -right-6" />
            </span>
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
            Live pace tracking, 90-day streak momentum, and show output breakdowns.
          </p>
        </div>

        {/* Period Toggle Pills */}
        <div
          role="tablist"
          aria-label="Analytics timeframe"
          data-no-swipe="true"
          className="inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-full fl-card self-start md:self-auto"
        >
          {PERIOD_OPTIONS.map((opt) => {
            const active = period === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setPeriod(opt.id)}
                className={`h-9 px-3.5 rounded-full text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#E5F73B] text-[#09090B] shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. GOAL PROGRESS & PACE HERO CARD */}
      <section className="fl-card p-6 sm:p-7 relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              <Target className="w-4 h-4 text-[#7A8700] dark:text-[#E5F73B]" aria-hidden="true" />
              <span>Monthly Goal Pace · {monthLabel}</span>
            </div>
            <div className="mt-2 flex items-baseline gap-2 flex-wrap">
              <span className="font-mono text-4xl sm:text-5xl font-extrabold tracking-tight text-zinc-950 dark:text-white tabular-nums">
                <OdometerNumber value={currentHero.main} />
              </span>
              <span className="font-mono text-xl font-semibold text-zinc-400 dark:text-zinc-500 tabular-nums">
                <OdometerNumber value={currentHero.seconds} />
              </span>
              <span className="font-mono text-sm font-semibold text-zinc-500 dark:text-zinc-400 tabular-nums">
                / {goalHoursVal}h target
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start">
            <span className="h-10 px-4 rounded-full bg-[#111114] dark:bg-[#E5F73B] text-white dark:text-[#09090B] font-mono text-sm font-extrabold inline-flex items-center tabular-nums">
              <OdometerNumber value={`${pace.goalPercent}%`} />
            </span>
            <button
              type="button"
              onClick={onOpenReminderSettings}
              aria-label="Notification settings"
              title="Notification settings"
              className="relative w-10 h-10 rounded-full fl-nested hover:border-zinc-400 dark:hover:border-[#E5F73B]/60 text-zinc-800 dark:text-zinc-200 inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              {(settings.pushEnabled || settings.reminderEnabled) && (
                <span
                  aria-hidden="true"
                  className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#E5F73B] ring-2 ring-white dark:ring-[#1D1D23]"
                />
              )}
            </button>
            {!editingTargets && (
              <button
                type="button"
                onClick={openInlineTargetEdit}
                className="h-10 px-4 rounded-full fl-nested hover:border-zinc-400 dark:hover:border-[#E5F73B]/60 text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Edit Goals</span>
              </button>
            )}
          </div>
        </div>

        {/* Hatched Goal Progress Bar */}
        <div className="mt-5 h-3.5 w-full rounded-full hatched-track overflow-hidden bg-zinc-200/70 dark:bg-white/[0.04] border border-zinc-200/80 dark:border-white/[0.06]">
          <div
            className="h-full rounded-full bg-[#E5F73B] transition-all duration-500"
            style={{
              width: `${pace.currentSeconds > 0 ? Math.max(3, progressClamped) : 0}%`,
            }}
          />
        </div>

        {/* Pace Metrics Row */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl fl-nested p-3.5">
            <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
              Remaining Hours
            </p>
            <p className="mt-1 font-mono text-lg font-bold text-zinc-950 dark:text-white tabular-nums">
              {pace.isGoalMet ? 'Goal Reached' : `${remainingHoursVal} hrs left`}
            </p>
          </div>

          <div className="rounded-2xl fl-nested p-3.5">
            <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
              Daily Pace Needed
            </p>
            <p className="mt-1 font-mono text-lg font-bold text-zinc-950 dark:text-[#E5F73B] tabular-nums">
              {pace.isGoalMet
                ? 'On Track'
                : `${paceMinutesPerDay}m / day`}
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
              Across {pace.daysLeftInMonth}{' '}
              {pace.daysLeftInMonth === 1 ? 'day' : 'days'} remaining
            </p>
          </div>

          <div className="rounded-2xl fl-nested p-3.5">
            <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
              Daily Target
            </p>
            <p className="mt-1 font-mono text-lg font-bold text-zinc-950 dark:text-white tabular-nums">
              {settings.dailyTargetMinutes}m / day
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
              Baseline studio cadence
            </p>
          </div>
        </div>

        {/* Inline Quick-Edit Goal Panel */}
        {editingTargets && (
          <form
            onSubmit={handleSaveInlineTargets}
            className="mt-4 p-4 rounded-2xl border border-[#E5F73B]/45 bg-[#E5F73B]/8 dark:bg-[#1A1A20] flex flex-col sm:flex-row items-stretch sm:items-end gap-3 animate-panel-enter"
          >
            <div className="flex-1">
              <label
                htmlFor="inline-monthly-goal"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
              >
                Monthly Goal (Hours)
              </label>
              <input
                id="inline-monthly-goal"
                type="number"
                min={1}
                max={500}
                step={0.5}
                value={goalHoursInput}
                onChange={(e) => setGoalHoursInput(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl fl-nested font-mono text-[16px] sm:text-sm font-bold text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
              />
            </div>

            <div className="flex-1">
              <label
                htmlFor="inline-daily-target"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
              >
                Daily Target (Minutes)
              </label>
              <input
                id="inline-daily-target"
                type="number"
                min={5}
                max={720}
                step={5}
                value={dailyTargetInput}
                onChange={(e) => setDailyTargetInput(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl fl-nested font-mono text-[16px] sm:text-sm font-bold text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setEditingTargets(false)}
                className="h-10 px-3.5 rounded-full fl-nested text-xs font-semibold text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cancel</span>
              </button>
              <button
                type="submit"
                disabled={savingTargets}
                className="h-10 px-4 rounded-full bg-[#E5F73B] hover:bg-[#D8EB2B] text-[#09090B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                <span>{savingTargets ? 'Saving...' : 'Save Goals'}</span>
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Clean Empty State if 0 total logs */}
      {logs.length === 0 ? (
        <section className="fl-card p-8 sm:p-12 text-center flex flex-col items-center">
          <BrandLogo variant="iconOnly" size="lg" />
          <h2 className="mt-5 text-xl sm:text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-white">
            No production analytics yet
          </h2>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400 max-w-md">
            Log your first episode to light up your 90-day streak heatmap, daily output bar chart, platform donut, and top shows leaderboard.
          </p>
          <button
            type="button"
            onClick={onNavigateLogWork}
            className="mt-6 h-12 px-6 rounded-full bg-[#E5F73B] hover:bg-[#D8EB2B] text-[#09090B] text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
            <span>Log Your First Episode</span>
          </button>
        </section>
      ) : (
        <>
          {/* 2. DAILY STREAK SUMMARY STRIP + 90-DAY ACTIVITY HEATMAP */}
          <section className="fl-card p-5 sm:p-6 space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-2xl fl-nested p-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  <Flame className="w-4 h-4 text-amber-500 dark:text-[#E5F73B]" aria-hidden="true" />
                  <span>Current Streak</span>
                </div>
                <p className="mt-2 font-mono text-2xl font-extrabold text-zinc-950 dark:text-white tabular-nums inline-flex items-baseline gap-1.5">
                  <OdometerNumber value={String(dailyStreak)} />
                  <span>{dailyStreak === 1 ? 'day' : 'days'}</span>
                </p>
              </div>

              <div className="rounded-2xl fl-nested p-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  <Trophy className="w-4 h-4 text-[#7A8700] dark:text-[#E5F73B]" aria-hidden="true" />
                  <span>Longest Streak</span>
                </div>
                <p className="mt-2 font-mono text-2xl font-extrabold text-zinc-950 dark:text-white tabular-nums inline-flex items-baseline gap-1.5">
                  <OdometerNumber value={String(longestStreak)} />
                  <span>{longestStreak === 1 ? 'day' : 'days'}</span>
                </p>
              </div>

              <div className="rounded-2xl fl-nested p-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  <CalendarDays className="w-4 h-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                  <span>Active Days</span>
                </div>
                <p className="mt-2 font-mono text-2xl font-extrabold text-zinc-950 dark:text-white tabular-nums">
                  <OdometerNumber value={String(periodSummary.activeDays)} />
                </p>
              </div>

              <div className="rounded-2xl fl-nested p-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  <TrendingUp className="w-4 h-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                  <span>Avg / Active Day</span>
                </div>
                <p className="mt-2 font-mono text-2xl font-extrabold text-zinc-950 dark:text-white tabular-nums">
                  <OdometerNumber value={formatShortDuration(avgPerActiveDaySec)} />
                </p>
              </div>
            </div>

            {/* 13-Week (91-Day) Activity Heatmap */}
            <div className="pt-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                <div>
                  <h2 className="text-sm font-bold text-zinc-950 dark:text-white">
                    90-Day Production Heatmap
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {selectedHeatmapDay
                      ? `${formatReadableDate(selectedHeatmapDay.iso)} · ${
                          selectedHeatmapDay.totalSeconds > 0
                            ? `${formatShortDuration(selectedHeatmapDay.totalSeconds)} across ${
                                selectedHeatmapDay.episodeCount
                              } ${selectedHeatmapDay.episodeCount === 1 ? 'episode' : 'episodes'}`
                            : 'No episodes logged'
                        }`
                      : 'Hover or tap any square to inspect exact daily output.'}
                  </p>
                </div>

                {/* Intensity Legend */}
                <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 shrink-0">
                  <span>Less</span>
                  {[0, 1, 2, 3, 4].map((lvl) => (
                    <span
                      key={lvl}
                      className={`w-3.5 h-3.5 rounded-[4px] ${getHeatmapCellClass({
                        iso: '',
                        totalSeconds: lvl,
                        episodeCount: lvl,
                        level: lvl as 0 | 1 | 2 | 3 | 4,
                        isFuture: false,
                      })}`}
                    />
                  ))}
                  <span>More</span>
                </div>
              </div>

              <div data-no-swipe="true" className="overflow-x-auto pb-1">
                <div className="inline-flex items-start gap-2 min-w-full sm:min-w-0">
                  {/* Weekday labels */}
                  <div className="grid grid-rows-7 gap-1.5 pr-1 text-[10px] font-mono text-zinc-500 dark:text-zinc-500 shrink-0">
                    {HEATMAP_WEEKDAYS.map((wd, idx) => (
                      <span
                        key={wd}
                        className="h-4 sm:h-[18px] flex items-center leading-none"
                      >
                        {idx % 2 === 1 ? wd : ''}
                      </span>
                    ))}
                  </div>

                  {/* 13 Week Columns */}
                  <div className="flex-1 grid grid-cols-13 gap-1.5">
                    {heatmapWeeks.map((week, wIdx) => (
                      <div key={wIdx} className="grid grid-rows-7 gap-1.5">
                        {week.map((day) => {
                          const isSelected = selectedHeatmapDay?.iso === day.iso;
                          return (
                            <button
                              key={day.iso}
                              type="button"
                              disabled={day.isFuture}
                              onMouseEnter={() => setSelectedHeatmapDay(day)}
                              onFocus={() => setSelectedHeatmapDay(day)}
                              onClick={() => setSelectedHeatmapDay(day)}
                              title={
                                day.isFuture
                                  ? day.iso
                                  : `${formatReadableDate(day.iso)}: ${formatShortDuration(
                                      day.totalSeconds
                                    )} (${day.episodeCount} eps)`
                              }
                              aria-label={`${formatReadableDate(day.iso)}: ${formatShortDuration(
                                day.totalSeconds
                              )}, ${day.episodeCount} episodes`}
                              className={`h-4 sm:h-[18px] w-full min-w-[14px] rounded-[5px] transition-transform cursor-pointer disabled:cursor-default ${getHeatmapCellClass(
                                day
                              )} ${
                                isSelected
                                  ? 'ring-2 ring-zinc-950 dark:ring-white scale-110 z-10'
                                  : 'hover:scale-110'
                              }`}
                            />
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 3. LIVE RECHARTS VISUALIZATIONS: DAILY OUTPUT BAR CHART + PLATFORM DONUT */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <DailyOutputChartCard
              dailySeries={dailySeries}
              totalSeconds={periodSummary.totalSeconds}
              isDark={isDark}
            />
            <PlatformBreakdownCard
              brandBreakdown={brandBreakdown}
              episodeCount={periodSummary.episodeCount}
              donutColors={donutColors}
            />
          </div>

          {/* 4. FIRST-PASS EFFICIENCY & REWORK RATIO */}
          <EfficiencyAnalyticsCard logs={periodLogs} />

          {/* 4.5 ON-DEMAND AI STUDIO COACH (24H CACHED, HIDDEN WHEN AI ASSIST IS OFF) */}
          {aiEnabled && (
            <section
              data-testid="ai-studio-coach-card"
              aria-labelledby="ai-studio-coach-heading"
              className="fl-card p-5 sm:p-6 space-y-4 min-w-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-full bg-[#111114] dark:bg-[#E5F73B]/15 text-[#E5F73B] border border-zinc-800 dark:border-[#E5F73B]/25 flex items-center justify-center shrink-0">
                    <Cpu className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2
                      id="ai-studio-coach-heading"
                      className="text-base font-bold text-zinc-950 dark:text-white leading-snug"
                    >
                      AI Studio Coach
                    </h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      On-demand production brief from aggregated studio stats
                    </p>
                  </div>
                </div>

                {coachData ? (
                  <button
                    type="button"
                    data-testid="ai-coach-refresh-btn"
                    disabled={coachLoading}
                    onClick={() => void handleGenerateStudioBrief()}
                    className="h-8 px-3 rounded-full fl-nested hover:border-zinc-400 dark:hover:border-[#E5F73B]/60 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 shrink-0"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${coachLoading ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>
                      {coachLoading
                        ? 'Refreshing...'
                        : `${formatCacheAgeLabel(coachData.cachedAt)} · Refresh`}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="ai-coach-generate-btn"
                    disabled={coachLoading}
                    onClick={() => void handleGenerateStudioBrief()}
                    className="h-10 px-4 rounded-full bg-[#E5F73B] hover:bg-[#D8EB2B] text-[#09090B] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 shrink-0"
                  >
                    {coachLoading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        <span>Analyzing...</span>
                      </>
                    ) : (
                      <span>Generate Weekly Brief</span>
                    )}
                  </button>
                )}
              </div>

              {coachError && (
                <p className="text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-2xl px-3.5 py-2.5">
                  {coachError}
                </p>
              )}

              {coachData && (
                <div className="space-y-3">
                  <p className="text-sm font-bold text-zinc-950 dark:text-[#E5F73B]">
                    {coachData.headline}
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {coachData.insights.slice(0, 3).map((item, idx) => (
                      <div
                        key={`${item.tag}-${idx}`}
                        className="rounded-2xl fl-nested p-3.5 space-y-1.5 min-w-0"
                      >
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#111114] dark:bg-[#E5F73B]/15 text-[#E5F73B] font-mono text-[10px] font-bold tracking-wider">
                          {item.tag}
                        </span>
                        <p className="text-xs font-bold text-zinc-950 dark:text-white leading-snug">
                          {item.title}
                        </p>
                        <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                          {item.action}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* 5. TOP SHOWS LEADERBOARD */}
          <section className="fl-card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-[#7A8700] dark:text-[#E5F73B]" aria-hidden="true" />
                <div>
                  <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                    Top Shows Leaderboard
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Ranked by total duration produced
                  </p>
                </div>
              </div>
              <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                {topShows.length} {topShows.length === 1 ? 'show' : 'shows'}
              </span>
            </div>

            {topShows.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400 py-4 text-center">
                No shows logged in this timeframe.
              </p>
            ) : (
              <div className="space-y-2.5">
                {topShows.map((item, idx) => (
                  <div
                    key={`${item.show}-${item.brand}`}
                    className="rounded-2xl fl-nested p-3.5 sm:p-4 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-full font-mono text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums ${
                          idx === 0
                            ? 'bg-[#E5F73B] text-[#09090B]'
                            : 'bg-zinc-200/80 dark:bg-white/[0.07] text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-zinc-950 dark:text-white truncate">
                          {item.show}
                        </p>
                        <div className="flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                          <span className="font-semibold">{item.brand}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Film className="w-3 h-3" aria-hidden="true" />
                            {item.episodeCount}{' '}
                            {item.episodeCount === 1 ? 'episode' : 'episodes'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="font-mono text-sm sm:text-base font-extrabold text-zinc-950 dark:text-[#E5F73B] tabular-nums">
                        {formatShortDuration(item.totalSeconds)}
                      </p>
                      <p className="font-mono text-[11px] text-zinc-500 tabular-nums">
                        {item.sharePercent}% share
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
});

InsightsPage.displayName = 'InsightsPage';
