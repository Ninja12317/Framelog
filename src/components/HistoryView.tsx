import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Layers,
  List,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ExportFormat,
  HistoryTimePreset,
  WorkLog,
} from '../types/workLog';
import {
  calculateFilteredSummary,
  filterHistoryLogs,
  formatDurationClock,
  formatEpisodesBreakdown,
  formatFullDuration,
  formatReadableDate,
  formatShortDuration,
  groupLogsByDate,
  resolvePresetDateRange,
} from '../utils/metrics';
import {
  copyTextToClipboard,
  formatDailyWhatsAppUpdate,
  formatSingleLogWhatsAppUpdate,
} from '../utils/whatsappFormatter';
import { EpisodeLogCard } from './DashboardView';
import { SignaturePillButton, SparkAccent } from './BrandIcons';
import { BrandLogo } from './BrandLogo';
import { WhatsAppAiPolishButton } from './WhatsAppAiPolishButton';
import type { WhatsAppPreviewPayload } from './WhatsAppPreviewSheet';

interface HistoryViewProps {
  logs: WorkLog[];
  brands: string[];
  todayIso: string;
  onNavigateLogWork: () => void;
  onEditLog: (log: WorkLog) => void;
  onRequestDeleteLog: (log: WorkLog) => void;
  onOpenExportModal: (format: ExportFormat, brand?: string) => void;
  onOpenWhatsAppPreview: (payload: WhatsAppPreviewPayload) => void;
  onNotify: (message: string) => void;
}

const TIME_PRESETS: Array<{ id: HistoryTimePreset; label: string }> = [
  { id: 'all', label: 'All Time' },
  { id: 'this_month', label: 'This Month' },
  { id: 'last_month', label: 'Last Month' },
  { id: 'this_week', label: 'This Week' },
  { id: 'custom', label: 'Custom Range' },
];

export const HistoryView: React.FC<HistoryViewProps> = React.memo(({
  logs,
  brands,
  todayIso,
  onNavigateLogWork,
  onEditLog,
  onRequestDeleteLog,
  onOpenExportModal,
  onOpenWhatsAppPreview,
  onNotify,
}) => {
  const [preset, setPreset] = useState<HistoryTimePreset>('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('All');
  const [selectedShow, setSelectedShow] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [viewMode, setViewMode] = useState<'grouped' | 'table'>('grouped');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
        copiedTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const availableShows = useMemo(() => {
    const set = new Set<string>();
    for (const log of logs) {
      if (selectedBrand === 'All' || log.brand === selectedBrand) {
        if (log.show.trim()) set.add(log.show.trim());
      }
    }
    return ['All', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [logs, selectedBrand]);

  const filteredLogs = useMemo(
    () =>
      filterHistoryLogs(logs, {
        preset,
        customStart,
        customEnd,
        brand: selectedBrand,
        show: selectedShow,
        searchQuery: debouncedSearch,
        todayIso,
      }),
    [logs, preset, customStart, customEnd, selectedBrand, selectedShow, debouncedSearch, todayIso]
  );

  const summary = useMemo(() => calculateFilteredSummary(filteredLogs), [filteredLogs]);
  const groupedByDate = useMemo(() => groupLogsByDate(filteredLogs), [filteredLogs]);

  const rangeMeta = useMemo(
    () => resolvePresetDateRange(preset, todayIso, customStart, customEnd),
    [preset, todayIso, customStart, customEnd]
  );

  const handleOpenExport = (format: ExportFormat) => {
    onOpenExportModal(format, selectedBrand);
  };

  const scheduleClearCopied = (targetKey: string) => {
    if (copiedTimerRef.current !== null) {
      window.clearTimeout(copiedTimerRef.current);
    }
    copiedTimerRef.current = window.setTimeout(() => {
      setCopiedKey((curr) => (curr === targetKey ? null : curr));
      copiedTimerRef.current = null;
    }, 1600);
  };

  const handleCopyDay = async (dateIso: string, dayLogs: WorkLog[]) => {
    const text = formatDailyWhatsAppUpdate(dateIso, dayLogs);
    const ok = await copyTextToClipboard(text);
    if (ok) {
      const key = `day:${dateIso}`;
      setCopiedKey(key);
      onNotify('Daily update copied for WhatsApp ✓');
      scheduleClearCopied(key);
    } else {
      onNotify('Could not copy daily update right now.');
    }
  };

  const handleCopyRow = async (log: WorkLog) => {
    const text = formatSingleLogWhatsAppUpdate(log);
    const ok = await copyTextToClipboard(text);
    if (ok) {
      const key = `row:${log.id}`;
      setCopiedKey(key);
      onNotify('Entry copied for WhatsApp ✓');
      scheduleClearCopied(key);
    } else {
      onNotify('Could not copy entry right now.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Export Toolbar */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-950 dark:text-white leading-tight">
            Production{' '}
            <span className="relative inline-block text-zinc-950 dark:text-[#E5F73B]">
              <SparkAccent className="w-6 h-5 absolute -top-4 -right-5 pointer-events-none" />
              <span className="dark:text-[#E5F73B] underline decoration-[#E5F73B] decoration-4 underline-offset-4 dark:no-underline">
                History
              </span>
            </span>
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
            Filter episodic archives and export CSV, Excel workbooks, or client PDF reports
          </p>
        </div>

        {/* Export Toolbar */}
        <div
          role="group"
          aria-label="Export work logs"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            onClick={() => handleOpenExport('csv')}
            disabled={logs.length === 0}
            className="h-10 px-4 rounded-full fl-nested hover:border-zinc-400 dark:hover:border-[#E5F73B]/60 text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5 transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenExport('xlsx')}
            disabled={logs.length === 0}
            className="h-10 px-4 rounded-full fl-nested hover:border-zinc-400 dark:hover:border-[#E5F73B]/60 text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5 transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>Export Excel</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenExport('pdf')}
            disabled={logs.length === 0}
            className="h-10 px-4 rounded-full bg-[#111114] dark:bg-[#E5F73B] text-white dark:text-[#09090B] hover:bg-zinc-800 dark:hover:bg-[#D8EB2B] text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap shadow-xs"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export PDF</span>
          </button>
        </div>
      </header>

      {/* 1. FILTER & SEARCH BAR */}
      <section aria-label="History filters" className="fl-card p-4 sm:p-5 space-y-4">
        {/* Time Presets */}
        <div data-no-swipe="true" className="flex flex-wrap items-center gap-2">
          {TIME_PRESETS.map((p) => {
            const active = preset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                aria-pressed={active}
                className={`h-9 px-3.5 rounded-full text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#E5F73B] text-[#09090B] border-[#E5F73B]'
                    : 'fl-nested text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-white/20'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {/* Custom Date Range Pickers */}
        {preset === 'custom' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 animate-panel-enter">
            <div className="min-w-0">
              <label
                htmlFor="history-start-date"
                className="block text-[11px] uppercase tracking-wider font-semibold text-zinc-500 dark:text-zinc-400 mb-1"
              >
                Start Date
              </label>
              <input
                id="history-start-date"
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="w-full h-11 px-3.5 rounded-[18px] fl-nested font-mono text-[16px] sm:text-xs font-semibold text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
              />
            </div>
            <div className="min-w-0">
              <label
                htmlFor="history-end-date"
                className="block text-[11px] uppercase tracking-wider font-semibold text-zinc-500 dark:text-zinc-400 mb-1"
              >
                End Date
              </label>
              <input
                id="history-end-date"
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="w-full h-11 px-3.5 rounded-[18px] fl-nested font-mono text-[16px] sm:text-xs font-semibold text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
              />
            </div>
          </div>
        )}

        {/* Search + Brand + Show Dropdowns */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative min-w-0">
            <Search
              className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search show, episode no., creations, corrections, notes..."
              aria-label="Search history logs"
              className="w-full h-11 pl-11 pr-9 rounded-[18px] fl-nested text-[16px] sm:text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setDebouncedSearch('');
                }}
                aria-label="Clear history search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="md:col-span-3 min-w-0">
            <label htmlFor="history-brand-filter" className="sr-only">
              Filter by Brand
            </label>
            <select
              id="history-brand-filter"
              value={selectedBrand}
              onChange={(e) => {
                setSelectedBrand(e.target.value);
                setSelectedShow('All');
              }}
              className="w-full h-11 px-3.5 rounded-[18px] fl-nested text-[16px] sm:text-xs font-semibold text-zinc-900 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B] cursor-pointer"
            >
              <option value="All">All Brands</option>
              {brands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3 min-w-0">
            <label htmlFor="history-show-filter" className="sr-only">
              Filter by Show
            </label>
            <select
              id="history-show-filter"
              value={selectedShow}
              onChange={(e) => setSelectedShow(e.target.value)}
              className="w-full h-11 px-3.5 rounded-[18px] fl-nested text-[16px] sm:text-xs font-semibold text-zinc-900 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B] cursor-pointer"
            >
              {availableShows.map((s) => (
                <option key={s} value={s}>
                  {s === 'All' ? 'All Shows' : s}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* 2. DYNAMIC FILTERED SUMMARY STRIP */}
      <section
        aria-label="Filtered production summary"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3.5"
      >
        <div className="fl-card rounded-[22px]! p-4">
          <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
            Total Filtered Duration
          </span>
          <div
            data-testid="history-total-duration"
            className="mt-1.5 font-mono text-xl sm:text-2xl font-bold text-zinc-950 dark:text-[#E5F73B] tabular-nums"
          >
            {formatFullDuration(summary.totalSeconds)}
          </div>
        </div>

        <div className="fl-card rounded-[22px]! p-4">
          <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
            Total Episodes
          </span>
          <div
            data-testid="history-total-episodes"
            className="mt-1.5 font-mono text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white tabular-nums"
          >
            {summary.episodeCount}
          </div>
        </div>

        <div className="fl-card rounded-[22px]! p-4">
          <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
            Total Logs
          </span>
          <div
            data-testid="history-total-logs"
            className="mt-1.5 font-mono text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white tabular-nums"
          >
            {summary.logCount}
          </div>
        </div>

        <div className="fl-card rounded-[22px]! p-4">
          <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
            Active Days
          </span>
          <div className="mt-1.5 font-mono text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white tabular-nums">
            {summary.activeDays}
          </div>
        </div>
      </section>

      {/* 3. VIEW MODE TOGGLE BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
          Showing <span className="font-mono font-bold text-zinc-900 dark:text-white">{filteredLogs.length}</span>{' '}
          {filteredLogs.length === 1 ? 'log' : 'logs'} · {rangeMeta.label}
        </div>

        <div
          role="group"
          aria-label="History view mode"
          className="inline-flex items-center p-1 rounded-full fl-nested"
        >
          <button
            type="button"
            onClick={() => setViewMode('grouped')}
            aria-pressed={viewMode === 'grouped'}
            className={`h-8 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              viewMode === 'grouped'
                ? 'bg-[#E5F73B] text-[#09090B]'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Grouped by Date</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            aria-pressed={viewMode === 'table'}
            className={`h-8 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              viewMode === 'table'
                ? 'bg-[#E5F73B] text-[#09090B]'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
            }`}
          >
            <List className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Compact List</span>
          </button>
        </div>
      </div>

      {/* 4. GROUPED BY DATE OR COMPACT LIST / TABLE VIEW */}
      {logs.length === 0 ? (
        <div
          data-testid="history-empty-state"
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
      ) : filteredLogs.length === 0 ? (
        <div className="fl-card p-10 text-center flex flex-col items-center justify-center">
          <CalendarDays className="w-8 h-8 text-zinc-400 mb-3" aria-hidden="true" />
          <h3 className="text-base font-bold text-zinc-950 dark:text-white">
            No matching history records
          </h3>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400 max-w-sm">
            Adjust your time preset, brand/show filter, or log a new episode to populate your archive.
          </p>
          <button
            type="button"
            onClick={onNavigateLogWork}
            className="mt-5 h-10 px-5 rounded-full bg-[#E5F73B] hover:bg-[#D8EB2B] text-[#09090B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
            <span>Log New Work</span>
          </button>
        </div>
      ) : viewMode === 'grouped' ? (
        <div data-testid="history-grouped-list" className="space-y-6">
          {groupedByDate.map((group) => (
            <div key={group.date} className="space-y-3">
              {/* Day Header with Combined Daily Total Duration + 1-Tap Copy Day */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <h2 className="text-sm sm:text-base font-bold text-zinc-950 dark:text-white">
                  {formatReadableDate(group.date)}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#111114] dark:bg-[#E5F73B]/15 text-[#E5F73B] border border-zinc-800 dark:border-[#E5F73B]/30 font-mono text-xs font-bold tabular-nums">
                    <span>Daily Total: {formatShortDuration(group.totalSeconds)}</span>
                    <span className="text-zinc-400 dark:text-[#E5F73B]/60" aria-hidden="true">
                      ·
                    </span>
                    <span>
                      {group.episodeCount} {group.episodeCount === 1 ? 'Ep' : 'Eps'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyDay(group.date, group.logs)}
                    aria-label={`Copy ${formatReadableDate(group.date)} update for WhatsApp`}
                    className={`h-8 px-3 rounded-full text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      copiedKey === `day:${group.date}`
                        ? 'bg-[#E5F73B] text-[#09090B] border-[#E5F73B]'
                        : 'fl-nested text-zinc-700 dark:text-zinc-200 hover:border-zinc-400 dark:hover:border-[#E5F73B]/60'
                    }`}
                  >
                    {copiedKey === `day:${group.date}` ? (
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedKey === `day:${group.date}` ? 'Copied' : 'Copy Day'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenWhatsAppPreview({
                        title: 'WhatsApp Update Preview',
                        subtitle: `${formatReadableDate(group.date)} · ${group.episodeCount} ${
                          group.episodeCount === 1 ? 'Episode' : 'Episodes'
                        }`,
                        message: formatDailyWhatsAppUpdate(group.date, group.logs),
                      })
                    }
                    aria-label={`Preview ${formatReadableDate(group.date)} WhatsApp update`}
                    title="Preview & share on WhatsApp"
                    className="w-8 h-8 rounded-full fl-nested hover:border-emerald-500/60 hover:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <WhatsAppAiPolishButton
                    rawText={formatDailyWhatsAppUpdate(group.date, group.logs)}
                    onNotify={onNotify}
                    compact
                    testId={`history-whatsapp-ai-polish-${group.date}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {group.logs.map((log) => (
                  <EpisodeLogCard
                    key={log.id}
                    log={log}
                    onEdit={onEditLog}
                    onDelete={onRequestDeleteLog}
                    onCopied={onNotify}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div data-testid="history-compact-table" data-no-swipe="true" className="fl-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-white/[0.08] text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Brand</th>
                  <th className="py-3.5 px-4">Show</th>
                  <th className="py-3.5 px-4">Episodes</th>
                  <th className="py-3.5 px-4 text-right">Total</th>
                  <th className="py-3.5 px-4">Notes</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/70 dark:divide-white/[0.06] text-xs">
                {filteredLogs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-zinc-50 dark:hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono text-zinc-600 dark:text-zinc-300 whitespace-nowrap tabular-nums">
                      {log.date}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                      {log.brand}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-zinc-950 dark:text-white">
                      {log.show}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-zinc-600 dark:text-zinc-300 tabular-nums">
                      {formatEpisodesBreakdown(log.episodes)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-zinc-950 dark:text-[#E5F73B] whitespace-nowrap tabular-nums">
                      {formatDurationClock(log.totalDurationSeconds)}
                    </td>
                    <td className="py-3.5 px-4 text-zinc-600 dark:text-zinc-400 max-w-[240px] truncate">
                      {log.creations || log.corrections || log.extraCorrections || log.description || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleCopyRow(log)}
                          aria-label={`Copy ${log.show} on ${log.date} for WhatsApp`}
                          title="Copy entry for WhatsApp"
                          className={`w-8 h-8 rounded-full fl-nested inline-flex items-center justify-center transition-colors cursor-pointer ${
                            copiedKey === `row:${log.id}`
                              ? 'border-[#E5F73B] text-[#5C6600] dark:text-[#E5F73B]'
                              : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-[#E5F73B]'
                          }`}
                        >
                          {copiedKey === `row:${log.id}` ? (
                            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditLog(log)}
                          aria-label={`Edit ${log.show} on ${log.date}`}
                          className="w-8 h-8 rounded-full fl-nested inline-flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-[#E5F73B] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDeleteLog(log)}
                          aria-label={`Delete ${log.show} on ${log.date}`}
                          className="w-8 h-8 rounded-full fl-nested inline-flex items-center justify-center text-zinc-500 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
});

HistoryView.displayName = 'HistoryView';
