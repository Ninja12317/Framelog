import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Film,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  DaySummary,
  MonthlySummary,
  WorkLog,
} from '../types/workLog';
import {
  calculateDaySummary,
  filterDashboardLogs,
  formatCompactDate,
  formatDurationClock,
  formatHeroDuration,
  formatMonthLabel,
  formatReadableDate,
  formatShortDayLabel,
  formatShortDuration,
  getWeekDays,
} from '../utils/metrics';
import {
  copyTextToClipboard,
  formatDailyWhatsAppUpdate,
  formatSingleLogWhatsAppUpdate,
} from '../utils/whatsappFormatter';
import { SignaturePillButton, SparkAccent } from './BrandIcons';
import { BrandLogo } from './BrandLogo';
import { OdometerNumber } from './OdometerNumber';
import { WhatsAppAiPolishButton } from './WhatsAppAiPolishButton';
import type { WhatsAppPreviewPayload } from './WhatsAppPreviewSheet';

interface DashboardViewProps {
  logs: WorkLog[];
  displayName: string;
  brands: string[];
  todayIso: string;
  selectedYear: number;
  selectedMonth: number;
  selectedDateIso: string;
  showWholeMonth: boolean;
  selectedBrand: string;
  searchQuery: string;
  monthlySummary: MonthlySummary;
  todaySummary: DaySummary;
  dailyStreak: number;
  onOpenSettings: () => void;
  onSelectBrand: (brand: string) => void;
  onSearchChange: (q: string) => void;
  onSelectDate: (iso: string) => void;
  onToggleWholeMonth: (showAll: boolean) => void;
  onNavigateLogWork: () => void;
  onEditLog: (log: WorkLog) => void;
  onRequestDeleteLog: (log: WorkLog) => void;
  onOpenWhatsAppPreview: (payload: WhatsAppPreviewPayload) => void;
  onNotify: (message: string) => void;
}

const HERO_STUDIO_IMAGE = '/src/assets/images/hero_studio_workstation_1796062527079.jpg';

export const EpisodeLogCard: React.FC<{
  log: WorkLog;
  onEdit: (log: WorkLog) => void;
  onDelete: (log: WorkLog) => void;
  onCopied?: (message: string) => void;
}> = React.memo(({ log, onEdit, onDelete, onCopied }) => {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  const handleCopyEntry = async () => {
    const text = formatSingleLogWhatsAppUpdate(log);
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopied(true);
      onCopied?.('Entry copied for WhatsApp ✓');
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 1600);
    } else {
      onCopied?.('Could not copy entry right now.');
    }
  };

  const noteItems = useMemo(() => {
    const list: Array<{ label: string; text: string; toneClass: string }> = [];
    if (log.creations) {
      list.push({
        label: 'Creations',
        text: log.creations,
        toneClass: 'text-emerald-700 dark:text-emerald-300',
      });
    }
    if (log.corrections) {
      list.push({
        label: 'Corrections',
        text: log.corrections,
        toneClass: 'text-amber-700 dark:text-amber-300',
      });
    }
    if (log.extraCorrections) {
      list.push({
        label: 'Extra Corr.',
        text: log.extraCorrections,
        toneClass: 'text-rose-700 dark:text-rose-300',
      });
    }
    if (log.description) {
      list.push({
        label: 'Notes',
        text: log.description,
        toneClass: 'text-zinc-600 dark:text-zinc-300',
      });
    }
    return list;
  }, [log.creations, log.corrections, log.extraCorrections, log.description]);

  const hasLongNotes =
    noteItems.length > 2 || noteItems.some((item) => item.text.length > 90);
  const visibleNotes = expanded ? noteItems : noteItems.slice(0, 2);

  return (
    <article className="fl-card fl-card-interactive rounded-[22px]! p-4 sm:p-5 flex flex-col justify-between min-w-0">
      <div>
        {/* Top Row: Brand, Date, Show Name + Total Entry Duration */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-zinc-900 text-white dark:bg-[#23232A] dark:text-zinc-200 font-semibold text-[11px] tracking-tight">
                {log.brand}
              </span>
              <span className="font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                {formatCompactDate(log.date)}
              </span>
              <span className="text-zinc-400 dark:text-zinc-600" aria-hidden="true">
                ·
              </span>
              <span className="font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                {log.episodes.length} {log.episodes.length === 1 ? 'Ep' : 'Eps'}
              </span>
            </div>

            <h3 className="mt-1.5 text-base sm:text-[17px] font-bold tracking-tight text-zinc-950 dark:text-white truncate">
              {log.show}
            </h3>
          </div>

          <div className="px-3 py-1.5 rounded-full bg-[#E5F73B] text-[#09090B] font-mono text-sm font-bold tabular-nums shrink-0 shadow-xs">
            {formatDurationClock(log.totalDurationSeconds)}
          </div>
        </div>

        {/* Individual Episode Pills */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {log.episodes.map((ep) => (
            <span
              key={ep.id}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full fl-nested font-mono text-[11px] font-semibold text-zinc-800 dark:text-zinc-200 tabular-nums"
            >
              <span>{ep.episodeNo || 'Episode'}</span>
              <span className="text-zinc-400 dark:text-zinc-500" aria-hidden="true">
                ·
              </span>
              <span className="text-[#5C6600] dark:text-[#E5F73B] font-bold">
                {formatDurationClock(ep.durationSeconds)}
              </span>
            </span>
          ))}
        </div>

        {/* Readable Creative / Revision Text Snippets */}
        {visibleNotes.length > 0 && (
          <div className="mt-3.5 pt-3 border-t border-zinc-200/80 dark:border-white/[0.06] space-y-1.5">
            {visibleNotes.map((item) => (
              <p
                key={item.label}
                className={`text-xs leading-relaxed text-zinc-600 dark:text-zinc-400 ${
                  !expanded ? 'line-clamp-2' : ''
                }`}
              >
                <span className={`font-bold mr-1.5 ${item.toneClass}`}>{item.label}:</span>
                {item.text}
              </p>
            ))}

            {hasLongNotes && (
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                aria-expanded={expanded}
                className="pt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-zinc-800 dark:text-[#E5F73B] hover:underline cursor-pointer"
              >
                <span>
                  {expanded
                    ? 'Show less'
                    : noteItems.length > 2
                    ? `View all ${noteItems.length} notes`
                    : 'Read full notes'}
                </span>
                {expanded ? (
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="mt-4 pt-3 border-t border-zinc-200/70 dark:border-white/[0.05] flex items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={() => void handleCopyEntry()}
          aria-label={`Copy ${log.show} on ${log.date} for WhatsApp`}
          title="Copy entry for WhatsApp"
          className={`h-9 w-9 rounded-full fl-nested inline-flex items-center justify-center transition-colors cursor-pointer ${
            copied
              ? 'border-[#E5F73B] text-[#5C6600] dark:text-[#E5F73B]'
              : 'text-zinc-500 hover:border-zinc-400 dark:hover:border-[#E5F73B]/60 hover:text-zinc-950 dark:hover:text-[#E5F73B]'
          }`}
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
          ) : (
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          onClick={() => onEdit(log)}
          aria-label={`Edit ${log.show} on ${log.date}`}
          className="h-9 px-3.5 rounded-full fl-nested hover:border-zinc-400 dark:hover:border-[#E5F73B]/60 text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer"
        >
          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Edit</span>
        </button>
        <button
          type="button"
          onClick={() => onDelete(log)}
          aria-label={`Delete ${log.show} on ${log.date}`}
          className="h-9 w-9 rounded-full fl-nested hover:border-red-500/40 hover:bg-red-500/10 text-zinc-500 hover:text-red-600 dark:hover:text-red-400 inline-flex items-center justify-center transition-colors cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </article>
  );
});

EpisodeLogCard.displayName = 'EpisodeLogCard';

const DashboardKpiGrid: React.FC<{
  todayIso: string;
  todaySummary: DaySummary;
  dailyStreak: number;
  monthLabel: string;
  monthlySummary: MonthlySummary;
}> = React.memo(({ todayIso, todaySummary, dailyStreak, monthLabel, monthlySummary }) => (
  <section aria-label="Production snapshot" className="grid grid-cols-1 md:grid-cols-3 gap-4">
    {/* Card 1: Today's Total Duration */}
    <div className="fl-card fl-card-interactive p-5 flex flex-col justify-between min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
          Today&apos;s Total Duration
        </span>
        <span className="font-mono text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">
          {formatCompactDate(todayIso)}
        </span>
      </div>
      <div
        data-testid="today-output-value"
        className="mt-3 font-mono text-2xl sm:text-[28px] font-bold tracking-tight text-zinc-950 dark:text-white tabular-nums"
      >
        <OdometerNumber value={formatShortDuration(todaySummary.totalSeconds)} />
      </div>
      <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
        {todaySummary.episodeCount}{' '}
        {todaySummary.episodeCount === 1 ? 'episode' : 'episodes'} across{' '}
        {todaySummary.logCount} {todaySummary.logCount === 1 ? 'entry' : 'entries'}
      </p>
    </div>

    {/* Card 2: Daily Streak */}
    <div className="fl-card fl-card-interactive p-5 flex flex-col justify-between min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
          Daily Streak
        </span>
        <span
          className={`text-[11px] font-semibold shrink-0 ${
            dailyStreak > 0
              ? 'text-[#5C6600] dark:text-[#E5F73B]'
              : 'text-zinc-500 dark:text-zinc-400'
          }`}
        >
          {dailyStreak > 0 ? 'Active streak' : 'Start today'}
        </span>
      </div>
      <div className="mt-3">
        <span
          data-testid="streak-value"
          className="font-mono text-2xl sm:text-[28px] font-bold tracking-tight text-zinc-950 dark:text-white tabular-nums inline-flex items-baseline gap-1.5"
        >
          <OdometerNumber value={String(dailyStreak)} />
          <span>{dailyStreak === 1 ? 'day' : 'days'}</span>
        </span>
      </div>
      <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
        {dailyStreak > 0
          ? 'Consecutive active production days'
          : 'Log an episode to ignite your streak'}
      </p>
    </div>

    {/* Card 3: Monthly Episodes */}
    <div className="fl-card fl-card-interactive p-5 flex flex-col justify-between min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
          Monthly Episodes
        </span>
        <span className="font-mono text-[11px] font-bold text-[#5C6600] dark:text-[#E5F73B] tabular-nums shrink-0">
          {monthLabel}
        </span>
      </div>
      <div
        data-testid="monthly-episodes-value"
        className="mt-3 font-mono text-2xl sm:text-[28px] font-bold tracking-tight text-zinc-950 dark:text-white tabular-nums inline-flex items-baseline gap-1.5"
      >
        <OdometerNumber value={String(monthlySummary.episodeCount)} />
        <span className="text-base font-semibold text-zinc-500 dark:text-zinc-400">
          {monthlySummary.episodeCount === 1 ? 'ep' : 'eps'}
        </span>
      </div>
      <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
        Daily avg:{' '}
        <span className="font-mono font-semibold text-zinc-800 dark:text-zinc-200">
          {formatShortDuration(monthlySummary.avgDailySeconds)}
        </span>
      </p>
    </div>
  </section>
));

DashboardKpiGrid.displayName = 'DashboardKpiGrid';

export const DashboardView: React.FC<DashboardViewProps> = React.memo(({
  logs,
  displayName,
  brands,
  todayIso,
  selectedYear,
  selectedMonth,
  selectedDateIso,
  showWholeMonth,
  selectedBrand,
  searchQuery,
  monthlySummary,
  todaySummary,
  dailyStreak,
  onOpenSettings,
  onSelectBrand,
  onSearchChange,
  onSelectDate,
  onToggleWholeMonth,
  onNavigateLogWork,
  onEditLog,
  onRequestDeleteLog,
  onOpenWhatsAppPreview,
  onNotify,
}) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState(searchQuery);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [copiedDaily, setCopiedDaily] = useState(false);
  const dailyCopyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (dailyCopyTimerRef.current !== null) {
        window.clearTimeout(dailyCopyTimerRef.current);
        dailyCopyTimerRef.current = null;
      }
    };
  }, []);

  // Sync external clears (e.g., reset logs) into local input
  useEffect(() => {
    setLocalSearch(searchQuery);
  }, [searchQuery]);

  // 150ms debounced search propagation for zero-lag typing
  useEffect(() => {
    if (localSearch === searchQuery) return;
    const timer = window.setTimeout(() => {
      onSearchChange(localSearch);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [localSearch, searchQuery, onSearchChange]);

  const monthLabel = formatMonthLabel(selectedYear, selectedMonth);
  const currentMonthLabel = formatMonthLabel(new Date().getFullYear(), new Date().getMonth());
  const heroDur = formatHeroDuration(monthlySummary.totalSeconds);
  const progressClamped = Math.min(100, monthlySummary.goalPercent);

  const weekDays = useMemo(
    () => getWeekDays(selectedDateIso, logs, todayIso),
    [selectedDateIso, logs, todayIso]
  );

  const selectedDaySummary = useMemo(
    () => calculateDaySummary(logs, selectedDateIso),
    [logs, selectedDateIso]
  );

  const visibleLogs = useMemo(
    () =>
      filterDashboardLogs(logs, {
        brand: selectedBrand,
        searchQuery,
        selectedDateIso,
        showWholeMonth,
        year: selectedYear,
        monthIndex: selectedMonth,
      }),
    [logs, selectedBrand, searchQuery, selectedDateIso, showWholeMonth, selectedYear, selectedMonth]
  );

  const filterBrands = useMemo(() => ['All', ...brands], [brands]);

  const dailyUpdateText = useMemo(() => {
    if (showWholeMonth || visibleLogs.length === 0) return '';
    return formatDailyWhatsAppUpdate(selectedDateIso, visibleLogs);
  }, [showWholeMonth, visibleLogs, selectedDateIso]);

  const handleCopyDailyUpdate = async () => {
    if (!dailyUpdateText) return;
    const ok = await copyTextToClipboard(dailyUpdateText);
    if (ok) {
      setCopiedDaily(true);
      onNotify('Daily update copied for WhatsApp ✓');
      if (dailyCopyTimerRef.current !== null) {
        window.clearTimeout(dailyCopyTimerRef.current);
      }
      dailyCopyTimerRef.current = window.setTimeout(() => {
        setCopiedDaily(false);
        dailyCopyTimerRef.current = null;
      }, 1800);
    } else {
      onNotify('Could not copy daily update right now.');
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. GREETING & BRAND FILTER PILLS */}
      <section aria-label="Greeting and filters" className="space-y-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-950 dark:text-white leading-tight">
            Hello,{' '}
            <span className="relative inline-block text-zinc-950 dark:text-[#E5F73B]">
              <SparkAccent className="w-6 h-5 absolute -top-4 -right-5 pointer-events-none" />
              <span className="dark:text-[#E5F73B] underline decoration-[#E5F73B] decoration-4 underline-offset-4 dark:no-underline">
                {displayName}
              </span>
            </span>
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400 font-medium tabular-nums">
            {formatReadableDate(todayIso)} · {monthlySummary.episodeCount}{' '}
            {monthlySummary.episodeCount === 1 ? 'episode' : 'episodes'}{' '}
            {monthLabel === currentMonthLabel ? 'this month' : `in ${monthLabel}`}
          </p>
        </div>

        {/* Scrollable Brand Filter Row + Search Toggle */}
        <div className="space-y-3">
          <div
            data-no-swipe="true"
            className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 pr-2"
          >
            <button
              type="button"
              onClick={() => {
                setSearchOpen((prev) => {
                  const next = !prev;
                  if (!next) {
                    setLocalSearch('');
                    onSearchChange('');
                  }
                  return next;
                });
              }}
              aria-label={searchOpen ? 'Close search bar' : 'Search episodes and notes'}
              aria-expanded={searchOpen}
              className={`w-10 h-10 rounded-full shrink-0 flex items-center justify-center border transition-colors cursor-pointer ${
                searchOpen || localSearch
                  ? 'bg-[#E5F73B] text-[#09090B] border-[#E5F73B]'
                  : 'fl-nested text-zinc-600 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-white/20'
              }`}
            >
              {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>

            {filterBrands.map((brand) => {
              const active = selectedBrand === brand;
              return (
                <button
                  key={brand}
                  type="button"
                  onClick={() => onSelectBrand(brand)}
                  className={`h-10 px-4 rounded-full text-xs sm:text-[13px] font-semibold shrink-0 whitespace-nowrap border transition-all duration-150 cursor-pointer ${
                    active
                      ? 'bg-[#E5F73B] text-[#09090B] border-[#E5F73B] shadow-xs'
                      : 'fl-nested text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-white/20 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  {brand}
                </button>
              );
            })}
          </div>

          {searchOpen && (
            <div className="relative animate-panel-enter">
              <Search
                className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="Search shows, episodes, creations, or revisions..."
                aria-label="Search work logs"
                autoFocus
                className="w-full h-11 pl-11 pr-10 rounded-full fl-nested text-[16px] sm:text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B] transition-colors"
              />
              {localSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setLocalSearch('');
                    onSearchChange('');
                  }}
                  aria-label="Clear search query"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 2. FEATURED HERO CARD: "MONTHLY OUTPUT" */}
      <section
        aria-label="Monthly output summary"
        className="rounded-[28px] relative overflow-hidden p-6 sm:p-7 bg-[#131317] text-white border border-zinc-800/80 dark:border-white/[0.09] shadow-[0_18px_45px_rgba(0,0,0,0.22)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
      >
        {!heroImgFailed && (
          <img
            src={HERO_STUDIO_IMAGE}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="pointer-events-none select-none absolute inset-y-0 right-0 w-full sm:w-[72%] h-full object-cover object-right grayscale contrast-125 opacity-40"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#131317] via-[#131317]/90 to-[#131317]/30"
        />

        <div className="relative z-10">
          <div className="flex items-center justify-between gap-4">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-zinc-300">
              <Calendar className="w-4 h-4 text-[#E5F73B]" aria-hidden="true" />
              <span>{monthLabel}</span>
              <span className="text-zinc-500" aria-hidden="true">
                ·
              </span>
              <span className="text-zinc-200 font-semibold">Monthly Output</span>
            </div>

            <button
              type="button"
              onClick={onNavigateLogWork}
              aria-label="Log new episode work"
              className="group w-11 h-11 rounded-full bg-[#25252C]/90 hover:bg-[#E5F73B] text-white hover:text-[#09090B] border border-white/12 flex items-center justify-center transition-all duration-150 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5F73B]"
            >
              <ArrowUpRight className="w-5 h-5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-5 sm:mt-6">
            <div
              data-testid="hero-monthly-total"
              className="font-mono text-4xl sm:text-6xl font-bold tracking-tight text-white tabular-nums leading-none inline-flex items-baseline flex-wrap"
            >
              <OdometerNumber value={heroDur.main} />
              <span className="text-xl sm:text-3xl font-semibold text-zinc-400 ml-1">
                <OdometerNumber value={heroDur.seconds} />
              </span>
            </div>
            <p className="mt-2.5 text-sm text-zinc-300 font-medium tabular-nums">
              {monthlySummary.episodeCount}{' '}
              {monthlySummary.episodeCount === 1 ? 'Episode' : 'Episodes'} across{' '}
              {monthlySummary.activeDaysCount}{' '}
              {monthlySummary.activeDaysCount === 1 ? 'Day' : 'Days'}
            </p>
          </div>

          <div className="mt-6 pt-5 border-t border-white/[0.08]">
            <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
              <button
                type="button"
                onClick={onOpenSettings}
                className="text-left group inline-flex items-center gap-2 text-zinc-300 hover:text-white transition-colors cursor-pointer"
              >
                <span className="font-semibold">Monthly Goal</span>
                <span className="font-mono text-xs text-zinc-400 group-hover:text-[#E5F73B] tabular-nums transition-colors">
                  {monthlySummary.completedHours}h / {monthlySummary.goalHours}h target
                </span>
              </button>
              <span className="font-mono font-bold text-[#E5F73B] tabular-nums">
                <OdometerNumber value={`${monthlySummary.goalPercent}%`} />
              </span>
            </div>

            <div className="mt-2.5 h-3 w-full rounded-full hatched-track bg-white/[0.05] overflow-hidden border border-white/[0.06]">
              <div
                className="h-full rounded-full bg-[#E5F73B] transition-all duration-300"
                style={{
                  width: `${
                    monthlySummary.totalSeconds > 0 ? Math.max(2, progressClamped) : 0
                  }%`,
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 3. 3 COMPACT BENTO MINI CARDS */}
      <DashboardKpiGrid
        todayIso={todayIso}
        todaySummary={todaySummary}
        dailyStreak={dailyStreak}
        monthLabel={monthLabel}
        monthlySummary={monthlySummary}
      />

      {/* 4. 7-DAY INTERACTIVE CALENDAR STRIP + DAY/MONTH FEED */}
      <section aria-label="Daily schedule and episode logs" className="space-y-4">
        <div data-no-swipe="true" className="fl-card p-3.5 sm:p-5">
          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {weekDays.map((day) => {
              const isSelected = !showWholeMonth && day.iso === selectedDateIso;
              return (
                <button
                  key={day.iso}
                  type="button"
                  onClick={() => {
                    onSelectDate(day.iso);
                    onToggleWholeMonth(false);
                  }}
                  aria-label={`${formatReadableDate(day.iso)}${
                    day.hasLogs ? `, ${day.episodeCount} episodes` : ''
                  }`}
                  aria-pressed={isSelected}
                  className={`flex flex-col items-center justify-center py-2 px-1 rounded-2xl transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5F73B] ${
                    isSelected
                      ? 'bg-zinc-900/[0.04] dark:bg-white/[0.04] text-zinc-950 dark:text-white'
                      : day.isToday
                      ? 'bg-zinc-900/[0.04] dark:bg-white/[0.05] text-zinc-950 dark:text-white hover:bg-zinc-900/[0.08] dark:hover:bg-white/[0.09]'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.05]'
                  }`}
                >
                  <span
                    className={`text-[11px] font-semibold ${
                      isSelected
                        ? 'text-zinc-900 dark:text-zinc-200'
                        : 'text-zinc-500 dark:text-zinc-500'
                    }`}
                  >
                    {day.dayShort}
                  </span>
                  <span
                    className={`mt-1 w-9 h-9 rounded-full flex items-center justify-center font-mono text-sm sm:text-base font-bold tabular-nums transition-colors ${
                      isSelected ? 'bg-[#E5F73B] text-[#09090B] shadow-xs' : ''
                    }`}
                  >
                    {day.dayNum}
                  </span>
                  <span className="mt-1 h-1.5 flex items-center justify-center">
                    {day.hasLogs && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isSelected
                            ? 'bg-[#09090B] dark:bg-[#E5F73B]'
                            : 'bg-[#7A8700] dark:bg-[#E5F73B]'
                        }`}
                      />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Section Header + Bold Selected Day Total Duration Badge + Show Whole Month Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-zinc-950 dark:text-white">
              {showWholeMonth
                ? `Monthly Flow · ${monthLabel}`
                : selectedDateIso === todayIso
                ? 'Work for Today'
                : `Work for ${formatShortDayLabel(selectedDateIso)}`}
            </h2>

            {!showWholeMonth ? (
              <span
                data-testid="selected-day-total-badge"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#111114] dark:bg-[#E5F73B]/15 text-[#E5F73B] border border-zinc-800 dark:border-[#E5F73B]/30 font-mono text-xs font-bold tabular-nums"
              >
                <span>{formatShortDayLabel(selectedDateIso)}</span>
                <span aria-hidden="true">·</span>
                <span>
                  Total: {formatShortDuration(selectedDaySummary.totalSeconds)} (
                  {selectedDaySummary.episodeCount}{' '}
                  {selectedDaySummary.episodeCount === 1 ? 'Ep' : 'Eps'})
                </span>
              </span>
            ) : (
              <span className="font-mono text-xs font-semibold text-zinc-500 dark:text-zinc-400 tabular-nums">
                {visibleLogs.length} {visibleLogs.length === 1 ? 'entry' : 'entries'}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!showWholeMonth && visibleLogs.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => void handleCopyDailyUpdate()}
                  aria-label="Copy daily update for WhatsApp"
                  className={`h-10 px-3.5 rounded-full text-xs font-semibold border inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                    copiedDaily
                      ? 'bg-[#E5F73B] text-[#09090B] border-[#E5F73B]'
                      : 'fl-nested text-zinc-800 dark:text-zinc-200 hover:border-zinc-400 dark:hover:border-[#E5F73B]/60'
                  }`}
                >
                  {copiedDaily ? (
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedDaily ? 'Copied' : 'Copy Update'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!dailyUpdateText) return;
                    onOpenWhatsAppPreview({
                      title: 'WhatsApp Update Preview',
                      subtitle: `${formatReadableDate(selectedDateIso)} · ${selectedDaySummary.episodeCount} ${
                        selectedDaySummary.episodeCount === 1 ? 'Episode' : 'Episodes'
                      }`,
                      message: dailyUpdateText,
                    });
                  }}
                  data-testid="dashboard-whatsapp-preview-btn"
                  aria-label="Preview and share daily update on WhatsApp"
                  title="Preview & share on WhatsApp"
                  className="w-10 h-10 rounded-full fl-nested hover:border-emerald-500/60 hover:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                </button>

                <WhatsAppAiPolishButton
                  rawText={dailyUpdateText}
                  onNotify={onNotify}
                  testId="dashboard-whatsapp-ai-polish-btn"
                />
              </>
            )}

            <button
              type="button"
              onClick={() => onToggleWholeMonth(!showWholeMonth)}
              aria-pressed={showWholeMonth}
              className={`h-10 px-4 rounded-full text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                showWholeMonth
                  ? 'bg-[#111114] text-[#E5F73B] border-zinc-900 dark:bg-[#E5F73B] dark:text-[#09090B] dark:border-[#E5F73B]'
                  : 'fl-nested text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-white/20'
              }`}
            >
              {showWholeMonth ? 'Showing Whole Month' : 'Show Whole Month'}
            </button>
          </div>
        </div>

        {/* Episode Feed or Empty State */}
        {visibleLogs.length > 0 ? (
          <div data-testid="episode-feed" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {visibleLogs.map((log) => (
              <EpisodeLogCard
                key={log.id}
                log={log}
                onEdit={onEditLog}
                onDelete={onRequestDeleteLog}
                onCopied={onNotify}
              />
            ))}
          </div>
        ) : logs.length === 0 ? (
          <div
            data-testid="dashboard-empty-state"
            className="fl-card p-8 sm:p-11 text-center flex flex-col items-center justify-center"
          >
            <BrandLogo variant="iconOnly" size="lg" />
            <h3 className="mt-5 text-lg sm:text-xl font-extrabold tracking-tight text-zinc-950 dark:text-white">
              Your studio log is ready.
            </h3>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400 max-w-md leading-relaxed">
              Record your first episode to start tracking your creative flow.
            </p>
            <div className="mt-6 w-full max-w-xs">
              <SignaturePillButton
                label="Log Your First Episode"
                icon="plus"
                onClick={onNavigateLogWork}
              />
            </div>
          </div>
        ) : (
          <div className="fl-card p-8 sm:p-10 text-center flex flex-col items-center justify-center">
            <div className="w-12 h-12 rounded-2xl fl-nested flex items-center justify-center text-zinc-500 dark:text-zinc-400 mb-4">
              <Film className="w-6 h-6" aria-hidden="true" />
            </div>
            <h3 className="text-base font-bold text-zinc-950 dark:text-white">
              No work logs for this view
            </h3>
            <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400 max-w-sm">
              {searchQuery || selectedBrand !== 'All'
                ? 'Try clearing your active filters or switch to Show Whole Month.'
                : 'No episodes logged on this date yet. Switch to Whole Month or record a new session.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              {!showWholeMonth && monthlySummary.logCount > 0 && (
                <button
                  type="button"
                  onClick={() => onToggleWholeMonth(true)}
                  className="h-11 px-5 rounded-full fl-nested text-sm font-semibold text-zinc-800 dark:text-zinc-200 hover:border-zinc-400 dark:hover:border-white/20 transition-colors cursor-pointer"
                >
                  View Whole Month ({monthlySummary.logCount})
                </button>
              )}
              <button
                type="button"
                onClick={onNavigateLogWork}
                className="h-11 px-5 rounded-full bg-[#E5F73B] hover:bg-[#D8EB2B] text-[#09090B] text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                <span>Log Episode</span>
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
});

DashboardView.displayName = 'DashboardView';
