import type {
  CalendarDay,
  DailyBarPoint,
  DaySummary,
  EpisodeDraft,
  EpisodeEntry,
  ExportFilterConfig,
  ExportFormat,
  FilteredSummary,
  HeatmapDay,
  HistoryTimePreset,
  InsightsPeriod,
  MonthlySummary,
  PaceMetrics,
  ShowLeaderboardItem,
  WorkLog,
  WorkLogDraft,
  WorkLogValidationErrors,
} from '../types/workLog';

const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function padTwo(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, '0');
}

export function clampMinutes(min: number): number {
  if (!Number.isFinite(min)) return 0;
  return Math.max(0, Math.min(999, Math.floor(min)));
}

export function clampSeconds(sec: number): number {
  if (!Number.isFinite(sec)) return 0;
  return Math.max(0, Math.min(59, Math.floor(sec)));
}

export function computeDurationSeconds(durationMin: number, durationSec: number): number {
  return clampMinutes(durationMin) * 60 + clampSeconds(durationSec);
}

export function normalizeEpisodes(drafts: EpisodeDraft[]): EpisodeEntry[] {
  return drafts.map((ep, idx) => {
    const durationMin = clampMinutes(ep.durationMin);
    const durationSec = clampSeconds(ep.durationSec);
    return {
      id: ep.id || `ep_${idx + 1}`,
      episodeNo: ep.episodeNo.trim(),
      durationMin,
      durationSec,
      durationSeconds: computeDurationSeconds(durationMin, durationSec),
    };
  });
}

export function sumEpisodesDuration(episodes: Array<{ durationMin: number; durationSec: number }>): number {
  return episodes.reduce(
    (sum, ep) => sum + computeDurationSeconds(ep.durationMin, ep.durationSec),
    0
  );
}

/**
 * Auto-increments an episode label if it ends with digits (e.g., "Ep 14" -> "Ep 15", "08" -> "09").
 */
export function suggestNextEpisodeNo(previous: string): string {
  const trimmed = previous.trim();
  if (!trimmed) return '';
  const match = /^(.*?)(\d+)$/.exec(trimmed);
  if (!match) return '';
  const prefix = match[1];
  const digits = match[2];
  const nextNum = Number.parseInt(digits, 10) + 1;
  const padded =
    digits.length > 1 && digits.startsWith('0')
      ? String(nextNum).padStart(digits.length, '0')
      : String(nextNum);
  return `${prefix}${padded}`;
}

/**
 * Formats seconds as MM:SS (or H:MM:SS if >= 1 hour).
 */
export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) {
    return `${hours}:${padTwo(mins)}:${padTwo(secs)}`;
  }
  return `${padTwo(mins)}:${padTwo(secs)}`;
}

/**
 * Formats seconds as "HHh MMm SSs" or "MMm SSs".
 */
export function formatFullDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) {
    return `${padTwo(hours)}h ${padTwo(mins)}m ${padTwo(secs)}s`;
  }
  return `${padTwo(mins)}m ${padTwo(secs)}s`;
}

/**
 * Formats seconds for the featured Monthly Output hero readout:
 * e.g. { main: "18h 42m", seconds: ":15s" } or { main: "36m", seconds: ":10s" }
 */
export function formatHeroDuration(totalSeconds: number): { main: string; seconds: string } {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  if (hours > 0) {
    return {
      main: `${hours}h ${padTwo(mins)}m`,
      seconds: `:${padTwo(secs)}s`,
    };
  }
  return {
    main: `${mins}m`,
    seconds: `:${padTwo(secs)}s`,
  };
}

/**
 * Compact readout for bento cards and form previews (e.g. "06m 35s" or "1h 12m").
 */
export function formatShortDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) {
    return `${hours}h ${padTwo(mins)}m`;
  }
  return `${padTwo(mins)}m ${padTwo(secs)}s`;
}

export function formatEpisodesBreakdown(episodes: EpisodeEntry[]): string {
  return episodes
    .map((ep) => {
      const label = ep.episodeNo || 'Episode';
      return `${label} (${formatDurationClock(ep.durationSeconds)})`;
    })
    .join('; ');
}

export function parseLocalIsoDate(iso: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
  }
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0);
}

export function toLocalIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = padTwo(date.getMonth() + 1);
  const day = padTwo(date.getDate());
  return `${year}-${month}-${day}`;
}

export function shiftIsoDays(iso: string, deltaDays: number): string {
  const d = parseLocalIsoDate(iso);
  d.setDate(d.getDate() + deltaDays);
  return toLocalIsoDate(d);
}

export function formatReadableDate(iso: string): string {
  const d = parseLocalIsoDate(iso);
  const wd = WEEKDAY_SHORT[d.getDay()];
  const mon = MONTH_SHORT[d.getMonth()];
  return `${wd}, ${mon} ${d.getDate()}, ${d.getFullYear()}`;
}

export function formatShortDayLabel(iso: string): string {
  const d = parseLocalIsoDate(iso);
  return `${WEEKDAY_SHORT[d.getDay()]}, ${MONTH_SHORT[d.getMonth()]} ${d.getDate()}`;
}

export function formatCompactDate(iso: string): string {
  const d = parseLocalIsoDate(iso);
  return `${MONTH_SHORT[d.getMonth()]} ${d.getDate()}`;
}

export function formatMonthLabel(year: number, monthIndex: number): string {
  return `${MONTH_SHORT[monthIndex]} ${year}`;
}

export function getMonthLogs(logs: WorkLog[], year: number, monthIndex: number): WorkLog[] {
  const prefix = `${year}-${padTwo(monthIndex + 1)}-`;
  return logs.filter((log) => log.date.startsWith(prefix));
}

export function calculateMonthlySummary(
  logs: WorkLog[],
  year: number,
  monthIndex: number,
  monthlyGoalMinutes: number
): MonthlySummary {
  const monthLogs = getMonthLogs(logs, year, monthIndex);
  let totalSeconds = 0;
  let episodeCount = 0;
  const activeDates = new Set<string>();

  for (const log of monthLogs) {
    totalSeconds += Math.max(0, log.totalDurationSeconds);
    episodeCount += log.episodes.length;
    activeDates.add(log.date);
  }

  const activeDaysCount = activeDates.size;
  const avgDailySeconds = activeDaysCount > 0 ? Math.round(totalSeconds / activeDaysCount) : 0;

  const safeGoalMinutes = Math.max(60, monthlyGoalMinutes || 1800);
  const goalSeconds = safeGoalMinutes * 60;
  const rawPercent = Math.round((totalSeconds / goalSeconds) * 100);
  const goalPercent = Math.max(0, Math.min(999, rawPercent));
  const goalHours = Number((safeGoalMinutes / 60).toFixed(1));
  const completedHours = Number((totalSeconds / 3600).toFixed(1));

  return {
    totalSeconds,
    logCount: monthLogs.length,
    episodeCount,
    activeDaysCount,
    avgDailySeconds,
    goalPercent,
    goalHours,
    completedHours,
  };
}

export function calculateDaySummary(
  logs: WorkLog[],
  dateIso: string,
  excludeLogId?: string | null
): DaySummary {
  const dayLogs = logs.filter(
    (log) => log.date === dateIso && (!excludeLogId || log.id !== excludeLogId)
  );
  let totalSeconds = 0;
  let episodeCount = 0;
  for (const log of dayLogs) {
    totalSeconds += Math.max(0, log.totalDurationSeconds);
    episodeCount += log.episodes.length;
  }
  return {
    totalSeconds,
    logCount: dayLogs.length,
    episodeCount,
  };
}

export function calculateFilteredSummary(logs: WorkLog[]): FilteredSummary {
  let totalSeconds = 0;
  let episodeCount = 0;
  const dates = new Set<string>();
  for (const log of logs) {
    totalSeconds += Math.max(0, log.totalDurationSeconds);
    episodeCount += log.episodes.length;
    dates.add(log.date);
  }
  return {
    totalSeconds,
    episodeCount,
    logCount: logs.length,
    activeDays: dates.size,
  };
}

export function calculateDailyStreak(logs: WorkLog[], todayIso: string): number {
  const dateSet = new Set(logs.map((l) => l.date));
  if (dateSet.size === 0) return 0;

  let cursor = todayIso;
  if (!dateSet.has(cursor)) {
    const yesterday = shiftIsoDays(todayIso, -1);
    if (!dateSet.has(yesterday)) {
      return 0;
    }
    cursor = yesterday;
  }

  let streak = 0;
  while (dateSet.has(cursor)) {
    streak += 1;
    cursor = shiftIsoDays(cursor, -1);
  }
  return streak;
}

export function getWeekDays(anchorIso: string, logs: WorkLog[], todayIso: string): CalendarDay[] {
  const anchor = parseLocalIsoDate(anchorIso);
  const sundayIso = shiftIsoDays(anchorIso, -anchor.getDay());

  const statsByDate = new Map<string, { logCount: number; episodeCount: number; totalSeconds: number }>();
  for (const log of logs) {
    const prev = statsByDate.get(log.date) ?? { logCount: 0, episodeCount: 0, totalSeconds: 0 };
    prev.logCount += 1;
    prev.episodeCount += log.episodes.length;
    prev.totalSeconds += Math.max(0, log.totalDurationSeconds);
    statsByDate.set(log.date, prev);
  }

  const days: CalendarDay[] = [];
  for (let i = 0; i < 7; i += 1) {
    const iso = shiftIsoDays(sundayIso, i);
    const d = parseLocalIsoDate(iso);
    const st = statsByDate.get(iso) ?? { logCount: 0, episodeCount: 0, totalSeconds: 0 };
    days.push({
      iso,
      dayShort: WEEKDAY_SHORT[d.getDay()],
      dayNum: d.getDate(),
      isToday: iso === todayIso,
      hasLogs: st.logCount > 0,
      logCount: st.logCount,
      episodeCount: st.episodeCount,
      totalSeconds: st.totalSeconds,
    });
  }
  return days;
}

export interface DashboardFilterOptions {
  brand: string;
  searchQuery: string;
  selectedDateIso: string;
  showWholeMonth: boolean;
  year: number;
  monthIndex: number;
}

export function matchesSearchQuery(log: WorkLog, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const episodeStr = log.episodes.map((e) => e.episodeNo).join(' ');
  const haystack = [
    log.brand,
    log.show,
    episodeStr,
    log.creations,
    log.corrections,
    log.extraCorrections,
    log.description,
    formatReadableDate(log.date),
  ]
    .join(' ')
    .toLowerCase();
  return haystack.includes(q);
}

export function filterDashboardLogs(logs: WorkLog[], options: DashboardFilterOptions): WorkLog[] {
  return logs
    .filter((log) => {
      if (options.showWholeMonth) {
        const prefix = `${options.year}-${padTwo(options.monthIndex + 1)}-`;
        if (!log.date.startsWith(prefix)) return false;
      } else if (log.date !== options.selectedDateIso) {
        return false;
      }

      if (options.brand !== 'All' && log.brand.toLowerCase() !== options.brand.toLowerCase()) {
        return false;
      }

      return matchesSearchQuery(log, options.searchQuery);
    })
    .sort((a, b) => (b.date !== a.date ? b.date.localeCompare(a.date) : b.createdAt - a.createdAt));
}

export interface HistoryFilterOptions {
  preset: HistoryTimePreset;
  customStart: string;
  customEnd: string;
  brand: string;
  show: string;
  searchQuery: string;
  todayIso: string;
}

export function resolvePresetDateRange(
  preset: HistoryTimePreset,
  todayIso: string,
  customStart: string,
  customEnd: string
): { start: string | null; end: string | null; label: string } {
  const today = parseLocalIsoDate(todayIso);
  const year = today.getFullYear();
  const month = today.getMonth();

  if (preset === 'all') {
    return { start: null, end: null, label: 'All Time' };
  }

  if (preset === 'this_month') {
    const start = toLocalIsoDate(new Date(year, month, 1, 12, 0, 0));
    const end = toLocalIsoDate(new Date(year, month + 1, 0, 12, 0, 0));
    return { start, end, label: `${formatMonthLabel(year, month)} (This Month)` };
  }

  if (preset === 'last_month') {
    const prev = new Date(year, month - 1, 1, 12, 0, 0);
    const start = toLocalIsoDate(prev);
    const end = toLocalIsoDate(new Date(prev.getFullYear(), prev.getMonth() + 1, 0, 12, 0, 0));
    return { start, end, label: `${formatMonthLabel(prev.getFullYear(), prev.getMonth())} (Last Month)` };
  }

  if (preset === 'this_week') {
    const start = shiftIsoDays(todayIso, -today.getDay());
    const end = shiftIsoDays(start, 6);
    return { start, end, label: `This Week (${formatCompactDate(start)} – ${formatCompactDate(end)})` };
  }

  const s = customStart || null;
  const e = customEnd || null;
  const label =
    s && e
      ? `${formatCompactDate(s)} – ${formatCompactDate(e)}`
      : s
      ? `From ${formatCompactDate(s)}`
      : e
      ? `Until ${formatCompactDate(e)}`
      : 'Custom Range';
  return { start: s, end: e, label };
}

export function filterHistoryLogs(logs: WorkLog[], options: HistoryFilterOptions): WorkLog[] {
  const range = resolvePresetDateRange(
    options.preset,
    options.todayIso,
    options.customStart,
    options.customEnd
  );

  return logs
    .filter((log) => {
      if (range.start && log.date < range.start) return false;
      if (range.end && log.date > range.end) return false;
      if (options.brand !== 'All' && log.brand.toLowerCase() !== options.brand.toLowerCase()) {
        return false;
      }
      if (options.show !== 'All' && log.show.toLowerCase() !== options.show.toLowerCase()) {
        return false;
      }
      return matchesSearchQuery(log, options.searchQuery);
    })
    .sort((a, b) => (b.date !== a.date ? b.date.localeCompare(a.date) : b.createdAt - a.createdAt));
}

export function groupLogsByDate(
  logs: WorkLog[]
): Array<{ date: string; logs: WorkLog[]; totalSeconds: number; episodeCount: number }> {
  const map = new Map<string, WorkLog[]>();
  for (const log of logs) {
    const arr = map.get(log.date) ?? [];
    arr.push(log);
    map.set(log.date, arr);
  }
  return [...map.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, dayLogs]) => ({
      date,
      logs: dayLogs.sort((a, b) => b.createdAt - a.createdAt),
      totalSeconds: dayLogs.reduce((sum, l) => sum + l.totalDurationSeconds, 0),
      episodeCount: dayLogs.reduce((sum, l) => sum + l.episodes.length, 0),
    }));
}

export function getShowSuggestions(logs: WorkLog[], selectedBrand: string, query: string): string[] {
  const q = query.trim().toLowerCase();
  const brandMatches = new Set<string>();
  const otherMatches = new Set<string>();

  for (const log of logs) {
    const name = log.show.trim();
    if (!name) continue;
    if (q && !name.toLowerCase().includes(q)) continue;
    if (selectedBrand && log.brand.toLowerCase() === selectedBrand.toLowerCase()) {
      brandMatches.add(name);
    } else {
      otherMatches.add(name);
    }
  }

  for (const name of brandMatches) {
    otherMatches.delete(name);
  }

  return [...brandMatches, ...otherMatches].slice(0, 6);
}

export function validateWorkLogDraft(draft: WorkLogDraft): WorkLogValidationErrors {
  const errors: WorkLogValidationErrors = {};

  if (!draft.date || !/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) {
    errors.date = 'Select a valid date.';
  }

  if (!draft.brand.trim()) {
    errors.brand = 'Choose a brand or platform.';
  }

  if (!draft.show.trim()) {
    errors.show = 'Enter the show or series name.';
  }

  if (!draft.episodes || draft.episodes.length === 0) {
    errors.episodes = 'Add at least one episode row.';
  } else {
    const totalSec = sumEpisodesDuration(draft.episodes);
    const hasAnyLabel = draft.episodes.some((ep) => ep.episodeNo.trim().length > 0);
    const hasNotes =
      draft.creations.trim().length > 0 ||
      draft.corrections.trim().length > 0 ||
      draft.extraCorrections.trim().length > 0 ||
      draft.description.trim().length > 0;

    if (totalSec <= 0 && !hasAnyLabel && !hasNotes) {
      errors.episodes = 'Add an episode duration, episode number, or workflow notes.';
    }
  }

  return errors;
}

export function getBrandBreakdown(
  logs: WorkLog[]
): Array<{ brand: string; totalSeconds: number; episodeCount: number; logCount: number; sharePercent: number }> {
  const map = new Map<string, { totalSeconds: number; episodeCount: number; logCount: number }>();
  let grandTotal = 0;

  for (const log of logs) {
    const prev = map.get(log.brand) ?? { totalSeconds: 0, episodeCount: 0, logCount: 0 };
    prev.totalSeconds += Math.max(0, log.totalDurationSeconds);
    prev.episodeCount += log.episodes.length;
    prev.logCount += 1;
    grandTotal += Math.max(0, log.totalDurationSeconds);
    map.set(log.brand, prev);
  }

  return [...map.entries()]
    .map(([brand, stats]) => ({
      brand,
      totalSeconds: stats.totalSeconds,
      episodeCount: stats.episodeCount,
      logCount: stats.logCount,
      sharePercent: grandTotal > 0 ? Math.round((stats.totalSeconds / grandTotal) * 100) : 0,
    }))
    .sort((a, b) => b.totalSeconds - a.totalSeconds);
}

/**
 * Formats a YYYY-MM string as "Dec 2026".
 */
export function formatYearMonthLabel(yearMonth: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(yearMonth);
  if (!match) return yearMonth || 'Selected Month';
  const year = Number(match[1]);
  const monthIdx = Math.max(0, Math.min(11, Number(match[2]) - 1));
  return `${MONTH_SHORT[monthIdx]} ${year}`;
}

/**
 * Filters work logs according to the Smart Export Modal configuration.
 */
export function filterLogsForExport(
  logs: WorkLog[],
  config: ExportFilterConfig,
  todayIso: string
): WorkLog[] {
  let start: string | null = null;
  let end: string | null = null;
  let monthPrefix: string | null = null;

  if (config.timeScope === 'specific_month') {
    if (/^\d{4}-\d{2}$/.test(config.specificMonthYear)) {
      monthPrefix = `${config.specificMonthYear}-`;
    }
  } else if (config.timeScope === 'this_week') {
    const today = parseLocalIsoDate(todayIso);
    start = shiftIsoDays(todayIso, -today.getDay());
    end = shiftIsoDays(start, 6);
  } else if (config.timeScope === 'custom_range') {
    start = config.customStart || null;
    end = config.customEnd || null;
  }

  const minMin =
    config.useDurationFilter && config.minDurationMin.trim() !== ''
      ? Number.parseFloat(config.minDurationMin)
      : null;
  const maxMin =
    config.useDurationFilter && config.maxDurationMin.trim() !== ''
      ? Number.parseFloat(config.maxDurationMin)
      : null;

  const minSeconds = minMin !== null && Number.isFinite(minMin) && minMin >= 0 ? minMin * 60 : null;
  const maxSeconds = maxMin !== null && Number.isFinite(maxMin) && maxMin >= 0 ? maxMin * 60 : null;

  return logs
    .filter((log) => {
      if (monthPrefix && !log.date.startsWith(monthPrefix)) return false;
      if (start && log.date < start) return false;
      if (end && log.date > end) return false;
      if (config.brand !== 'All' && log.brand.toLowerCase() !== config.brand.toLowerCase()) {
        return false;
      }
      if (minSeconds !== null && log.totalDurationSeconds < minSeconds) return false;
      if (maxSeconds !== null && log.totalDurationSeconds > maxSeconds) return false;
      return true;
    })
    .sort((a, b) => (b.date !== a.date ? b.date.localeCompare(a.date) : b.createdAt - a.createdAt));
}

/**
 * Produces human-readable labels for the PDF header, Excel summary, and live preview.
 */
export function describeExportScope(
  config: ExportFilterConfig,
  todayIso: string
): { rangeLabel: string; durationLabel: string; brandLabel: string } {
  let rangeLabel = 'All Time';

  if (config.timeScope === 'specific_month') {
    rangeLabel = formatYearMonthLabel(config.specificMonthYear);
  } else if (config.timeScope === 'this_week') {
    const today = parseLocalIsoDate(todayIso);
    const start = shiftIsoDays(todayIso, -today.getDay());
    const end = shiftIsoDays(start, 6);
    rangeLabel = `This Week (${formatCompactDate(start)} - ${formatCompactDate(end)})`;
  } else if (config.timeScope === 'custom_range') {
    if (config.customStart && config.customEnd) {
      rangeLabel = `${config.customStart} to ${config.customEnd}`;
    } else if (config.customStart) {
      rangeLabel = `From ${config.customStart}`;
    } else if (config.customEnd) {
      rangeLabel = `Until ${config.customEnd}`;
    } else {
      rangeLabel = 'Custom Date Range';
    }
  }

  let durationLabel = 'Any Duration';
  if (config.useDurationFilter) {
    const minVal = config.minDurationMin.trim();
    const maxVal = config.maxDurationMin.trim();
    if (minVal !== '' && maxVal !== '') {
      durationLabel = `${minVal}m - ${maxVal}m per entry`;
    } else if (minVal !== '') {
      durationLabel = `Min ${minVal}m per entry`;
    } else if (maxVal !== '') {
      durationLabel = `Max ${maxVal}m per entry`;
    }
  }

  const brandLabel = config.brand === 'All' ? 'All Brands' : config.brand;

  return { rangeLabel, durationLabel, brandLabel };
}

/**
 * Generates clean, descriptive export filenames such as FrameLog_Dec_2026.pdf
 * or FrameLog_2026-12-01_to_2026-12-15.xlsx.
 */
export function buildExportFilename(
  config: ExportFilterConfig,
  format: ExportFormat
): string {
  let scopeSlug = 'AllTime';

  if (config.timeScope === 'specific_month') {
    const match = /^(\d{4})-(\d{2})$/.exec(config.specificMonthYear);
    if (match) {
      const monthIdx = Math.max(0, Math.min(11, Number(match[2]) - 1));
      scopeSlug = `${MONTH_SHORT[monthIdx]}_${match[1]}`;
    } else {
      scopeSlug = 'Month';
    }
  } else if (config.timeScope === 'this_week') {
    scopeSlug = 'ThisWeek';
  } else if (config.timeScope === 'custom_range') {
    if (config.customStart && config.customEnd) {
      scopeSlug = `${config.customStart}_to_${config.customEnd}`;
    } else if (config.customStart) {
      scopeSlug = `From_${config.customStart}`;
    } else if (config.customEnd) {
      scopeSlug = `Until_${config.customEnd}`;
    } else {
      scopeSlug = 'CustomRange';
    }
  }

  const brandSlug =
    config.brand !== 'All'
      ? `_${config.brand.replace(/[^a-zA-Z0-9]+/g, '')}`
      : '';

  return `FrameLog_${scopeSlug}${brandSlug}.${format}`;
}

/**
 * Filters logs by Insights period: This Month | Last 30 Days | This Week | All Time.
 */
export function filterLogsByInsightsPeriod(
  logs: WorkLog[],
  period: InsightsPeriod,
  todayIso: string
): WorkLog[] {
  if (period === 'all') {
    return [...logs].sort((a, b) =>
      b.date !== a.date ? b.date.localeCompare(a.date) : b.createdAt - a.createdAt
    );
  }

  const today = parseLocalIsoDate(todayIso);
  let startIso = todayIso;
  let endIso = todayIso;

  if (period === 'this_month') {
    startIso = toLocalIsoDate(new Date(today.getFullYear(), today.getMonth(), 1, 12, 0, 0));
    endIso = toLocalIsoDate(new Date(today.getFullYear(), today.getMonth() + 1, 0, 12, 0, 0));
  } else if (period === 'last_30_days') {
    startIso = shiftIsoDays(todayIso, -29);
    endIso = todayIso;
  } else if (period === 'this_week') {
    startIso = shiftIsoDays(todayIso, -today.getDay());
    endIso = shiftIsoDays(startIso, 6);
  }

  return logs
    .filter((log) => log.date >= startIso && log.date <= endIso)
    .sort((a, b) => (b.date !== a.date ? b.date.localeCompare(a.date) : b.createdAt - a.createdAt));
}

/**
 * Calculates the all-time longest consecutive production streak in days.
 */
export function calculateLongestStreak(logs: WorkLog[]): number {
  const uniqueDates = Array.from(new Set(logs.map((l) => l.date))).sort((a, b) =>
    a.localeCompare(b)
  );
  if (uniqueDates.length === 0) return 0;

  let longest = 1;
  let current = 1;

  for (let i = 1; i < uniqueDates.length; i += 1) {
    const expectedNext = shiftIsoDays(uniqueDates[i - 1], 1);
    if (uniqueDates[i] === expectedNext) {
      current += 1;
      if (current > longest) longest = current;
    } else {
      current = 1;
    }
  }

  return longest;
}

/**
 * Calculates remaining hours and required daily pace for the current month's goal.
 */
export function calculateMonthlyPace(
  logs: WorkLog[],
  todayIso: string,
  monthlyGoalMinutes: number
): PaceMetrics {
  const today = parseLocalIsoDate(todayIso);
  const year = today.getFullYear();
  const month = today.getMonth();
  const lastDayOfMonth = new Date(year, month + 1, 0, 12, 0, 0).getDate();
  const daysLeftInMonth = Math.max(1, lastDayOfMonth - today.getDate() + 1);

  const monthLogs = getMonthLogs(logs, year, month);
  const currentSeconds = monthLogs.reduce((sum, l) => sum + Math.max(0, l.totalDurationSeconds), 0);
  const goalSeconds = Math.max(60, monthlyGoalMinutes || 1800) * 60;
  const remainingSeconds = Math.max(0, goalSeconds - currentSeconds);
  const dailyPaceNeededSeconds =
    remainingSeconds > 0 ? Math.ceil(remainingSeconds / daysLeftInMonth) : 0;
  const goalPercent = Math.max(0, Math.min(999, Math.round((currentSeconds / goalSeconds) * 100)));

  return {
    currentSeconds,
    goalSeconds,
    remainingSeconds,
    daysLeftInMonth,
    dailyPaceNeededSeconds,
    goalPercent,
    isGoalMet: remainingSeconds === 0 && goalSeconds > 0,
  };
}

/**
 * Builds a 13-week (91-day) calendar heatmap aligned Sun-Sat up through the week of todayIso.
 */
export function buildActivityHeatmap(
  logs: WorkLog[],
  todayIso: string,
  weeks = 13
): HeatmapDay[] {
  const byDate = new Map<string, { totalSeconds: number; episodeCount: number }>();
  for (const log of logs) {
    const prev = byDate.get(log.date) ?? { totalSeconds: 0, episodeCount: 0 };
    prev.totalSeconds += Math.max(0, log.totalDurationSeconds);
    prev.episodeCount += log.episodes.length;
    byDate.set(log.date, prev);
  }

  const today = parseLocalIsoDate(todayIso);
  const endOfGridIso = shiftIsoDays(todayIso, 6 - today.getDay());
  const totalDays = weeks * 7;
  const startOfGridIso = shiftIsoDays(endOfGridIso, -(totalDays - 1));

  // Compute reference max across the window for clean intensity scaling (minimum 30m baseline)
  let maxSeconds = 1800;
  const rawDays: Array<{ iso: string; totalSeconds: number; episodeCount: number; isFuture: boolean }> = [];
  for (let i = 0; i < totalDays; i += 1) {
    const iso = shiftIsoDays(startOfGridIso, i);
    const isFuture = iso > todayIso;
    const stats = byDate.get(iso) ?? { totalSeconds: 0, episodeCount: 0 };
    if (!isFuture && stats.totalSeconds > maxSeconds) {
      maxSeconds = stats.totalSeconds;
    }
    rawDays.push({
      iso,
      totalSeconds: isFuture ? 0 : stats.totalSeconds,
      episodeCount: isFuture ? 0 : stats.episodeCount,
      isFuture,
    });
  }

  return rawDays.map((day) => {
    let level: 0 | 1 | 2 | 3 | 4 = 0;
    if (day.totalSeconds > 0) {
      const ratio = day.totalSeconds / maxSeconds;
      if (ratio <= 0.25) level = 1;
      else if (ratio <= 0.5) level = 2;
      else if (ratio <= 0.78) level = 3;
      else level = 4;
    }
    return { ...day, level };
  });
}

/**
 * Builds daily output bar chart series (minutes per day) for the selected Insights period.
 */
export function buildDailyOutputSeries(
  logs: WorkLog[],
  period: InsightsPeriod,
  todayIso: string
): DailyBarPoint[] {
  const periodLogs = filterLogsByInsightsPeriod(logs, period, todayIso);
  const byDate = new Map<string, { totalSeconds: number; episodeCount: number }>();

  for (const log of periodLogs) {
    const prev = byDate.get(log.date) ?? { totalSeconds: 0, episodeCount: 0 };
    prev.totalSeconds += Math.max(0, log.totalDurationSeconds);
    prev.episodeCount += log.episodes.length;
    byDate.set(log.date, prev);
  }

  if (period === 'all') {
    const sortedDates = Array.from(byDate.keys()).sort((a, b) => a.localeCompare(b));
    const recentDates = sortedDates.slice(-30);
    return recentDates.map((iso) => {
      const st = byDate.get(iso) ?? { totalSeconds: 0, episodeCount: 0 };
      return {
        date: iso,
        label: formatCompactDate(iso),
        minutes: Number((st.totalSeconds / 60).toFixed(1)),
        totalSeconds: st.totalSeconds,
        episodeCount: st.episodeCount,
      };
    });
  }

  const today = parseLocalIsoDate(todayIso);
  let startIso = todayIso;
  let endIso = todayIso;

  if (period === 'this_week') {
    startIso = shiftIsoDays(todayIso, -today.getDay());
    endIso = shiftIsoDays(startIso, 6);
  } else if (period === 'last_30_days') {
    startIso = shiftIsoDays(todayIso, -29);
    endIso = todayIso;
  } else {
    // this_month up to today (or end of month if logs exist beyond today)
    startIso = toLocalIsoDate(new Date(today.getFullYear(), today.getMonth(), 1, 12, 0, 0));
    endIso = todayIso;
  }

  const points: DailyBarPoint[] = [];
  let cursor = startIso;
  let safety = 0;
  while (cursor <= endIso && safety < 40) {
    const st = byDate.get(cursor) ?? { totalSeconds: 0, episodeCount: 0 };
    const d = parseLocalIsoDate(cursor);
    points.push({
      date: cursor,
      label: period === 'this_week' ? WEEKDAY_SHORT[d.getDay()] : `${d.getDate()}`,
      minutes: Number((st.totalSeconds / 60).toFixed(1)),
      totalSeconds: st.totalSeconds,
      episodeCount: st.episodeCount,
    });
    cursor = shiftIsoDays(cursor, 1);
    safety += 1;
  }

  return points;
}

/**
 * Ranks top shows by total duration produced within the given logs.
 */
export function getTopShowsBreakdown(logs: WorkLog[], limit = 6): ShowLeaderboardItem[] {
  const map = new Map<
    string,
    { show: string; brand: string; totalSeconds: number; episodeCount: number; logCount: number }
  >();
  let grandTotal = 0;

  for (const log of logs) {
    const showName = log.show.trim() || 'Untitled Show';
    const key = `${showName.toLowerCase()}::${log.brand.toLowerCase()}`;
    const prev = map.get(key) ?? {
      show: showName,
      brand: log.brand,
      totalSeconds: 0,
      episodeCount: 0,
      logCount: 0,
    };
    prev.totalSeconds += Math.max(0, log.totalDurationSeconds);
    prev.episodeCount += log.episodes.length;
    prev.logCount += 1;
    grandTotal += Math.max(0, log.totalDurationSeconds);
    map.set(key, prev);
  }

  return [...map.values()]
    .sort((a, b) => b.totalSeconds - a.totalSeconds)
    .slice(0, limit)
    .map((item) => ({
      ...item,
      sharePercent: grandTotal > 0 ? Math.round((item.totalSeconds / grandTotal) * 100) : 0,
    }));
}
