import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  ExportFilterConfig,
  ExportFormat,
  ExportTimeScope,
  UserProfileSettings,
  WorkLog,
} from '../types/workLog';
import {
  buildExportFilename,
  calculateFilteredSummary,
  describeExportScope,
  filterLogsForExport,
  formatFullDuration,
  padTwo,
} from '../utils/metrics';
import {
  exportLogsToCsv,
  exportLogsToExcel,
  exportLogsToPdf,
} from '../utils/exportService';
import { SignaturePillButton } from './BrandIcons';

interface ExportModalProps {
  isOpen: boolean;
  initialFormat: ExportFormat;
  initialBrand?: string;
  logs: WorkLog[];
  brands: string[];
  settings: UserProfileSettings;
  todayIso: string;
  onClose: () => void;
  onExported: (message: string) => void;
}

const MONTH_OPTIONS = [
  { value: '01', label: 'January' },
  { value: '02', label: 'February' },
  { value: '03', label: 'March' },
  { value: '04', label: 'April' },
  { value: '05', label: 'May' },
  { value: '06', label: 'June' },
  { value: '07', label: 'July' },
  { value: '08', label: 'August' },
  { value: '09', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
];

const FORMAT_OPTIONS: Array<{
  id: ExportFormat;
  label: string;
  ext: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'csv', label: 'CSV', ext: '.csv', icon: Download },
  { id: 'xlsx', label: 'Excel', ext: '.xlsx', icon: FileSpreadsheet },
  { id: 'pdf', label: 'PDF Report', ext: '.pdf', icon: FileText },
];

const TIME_SCOPE_OPTIONS: Array<{ id: ExportTimeScope; label: string }> = [
  { id: 'all', label: 'All Time' },
  { id: 'specific_month', label: 'Specific Month' },
  { id: 'this_week', label: 'This Week' },
  { id: 'custom_range', label: 'Custom Date Range' },
];

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  initialFormat,
  initialBrand = 'All',
  logs,
  brands,
  settings,
  todayIso,
  onClose,
  onExported,
}) => {
  const defaultYear = todayIso.slice(0, 4);
  const defaultMonth = todayIso.slice(5, 7);

  const [format, setFormat] = useState<ExportFormat>(initialFormat);
  const [timeScope, setTimeScope] = useState<ExportTimeScope>('all');
  const [selectedYear, setSelectedYear] = useState(defaultYear);
  const [selectedMonth, setSelectedMonth] = useState(defaultMonth);
  const [customStart, setCustomStart] = useState(`${defaultYear}-${defaultMonth}-01`);
  const [customEnd, setCustomEnd] = useState(todayIso);
  const [useDurationFilter, setUseDurationFilter] = useState(false);
  const [minDurationMin, setMinDurationMin] = useState('');
  const [maxDurationMin, setMaxDurationMin] = useState('');
  const [brand, setBrand] = useState(initialBrand);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setFormat(initialFormat);
      setBrand(initialBrand || 'All');
      setSelectedYear(todayIso.slice(0, 4));
      setSelectedMonth(todayIso.slice(5, 7));
      setCustomStart(`${todayIso.slice(0, 7)}-01`);
      setCustomEnd(todayIso);
    }
  }, [isOpen, initialFormat, initialBrand, todayIso]);

  const yearOptions = useMemo(() => {
    const years = new Set<number>();
    const currentYr = Number.parseInt(todayIso.slice(0, 4), 10) || new Date().getFullYear();
    for (let y = currentYr - 2; y <= currentYr + 1; y += 1) {
      years.add(y);
    }
    for (const log of logs) {
      const y = Number.parseInt(log.date.slice(0, 4), 10);
      if (Number.isFinite(y)) years.add(y);
    }
    return Array.from(years)
      .sort((a, b) => b - a)
      .map(String);
  }, [logs, todayIso]);

  const config: ExportFilterConfig = useMemo(
    () => ({
      format,
      timeScope,
      specificMonthYear: `${selectedYear}-${padTwo(Number.parseInt(selectedMonth, 10) || 1)}`,
      customStart,
      customEnd,
      useDurationFilter,
      minDurationMin,
      maxDurationMin,
      brand,
    }),
    [
      format,
      timeScope,
      selectedYear,
      selectedMonth,
      customStart,
      customEnd,
      useDurationFilter,
      minDurationMin,
      maxDurationMin,
      brand,
    ]
  );

  const matchingLogs = useMemo(
    () => filterLogsForExport(logs, config, todayIso),
    [logs, config, todayIso]
  );

  const matchSummary = useMemo(
    () => calculateFilteredSummary(matchingLogs),
    [matchingLogs]
  );

  const scopeMeta = useMemo(
    () => describeExportScope(config, todayIso),
    [config, todayIso]
  );

  const previewFilename = useMemo(
    () => buildExportFilename(config, format),
    [config, format]
  );

  if (!isOpen) return null;

  const handleDownload = async () => {
    if (matchingLogs.length === 0 || isExporting) return;
    setIsExporting(true);
    try {
      let savedName = previewFilename;
      if (format === 'csv') {
        savedName = exportLogsToCsv(matchingLogs, config);
      } else if (format === 'xlsx') {
        savedName = await exportLogsToExcel(matchingLogs, config, todayIso);
      } else {
        savedName = await exportLogsToPdf(matchingLogs, settings, config, todayIso);
      }

      onExported(
        `Downloaded ${savedName} (${matchingLogs.length} ${matchingLogs.length === 1 ? 'entry' : 'entries'}).`
      );
      onClose();
    } catch {
      onExported('Could not generate report right now. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const ctaLabel = isExporting
    ? 'Generating Report...'
    : format === 'csv'
    ? 'Download CSV Report'
    : format === 'xlsx'
    ? 'Download Excel Workbook'
    : 'Download PDF Report';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl fl-card bg-white dark:bg-[#131318] border border-zinc-200 dark:border-white/10 shadow-2xl animate-panel-enter my-auto overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#111114] dark:bg-[#E5F73B]/15 text-[#E5F73B] flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="export-modal-title"
                className="text-lg sm:text-xl font-extrabold tracking-tight text-zinc-950 dark:text-white"
              >
                Export Work Report
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Choose format, time window, platform, and duration filter
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="w-10 h-10 rounded-full fl-nested flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 max-h-[75dvh] overflow-y-auto">
          {/* 1. Export Format Switcher */}
          <div className="space-y-2">
            <span className="text-xs font-bold text-zinc-500 dark:text-zinc-400 tracking-wide">
              Export Format
            </span>
            <div className="grid grid-cols-3 gap-2">
              {FORMAT_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = format === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFormat(opt.id)}
                    aria-pressed={active}
                    className={`h-11 px-3 rounded-2xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      active
                        ? 'bg-[#E5F73B] text-[#09090B] border-[#E5F73B] shadow-xs'
                        : 'fl-nested text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-white/20'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Time Period Selector */}
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-500 dark:text-zinc-400 tracking-wide">
              <Calendar className="w-3.5 h-3.5 text-[#7A8700] dark:text-[#E5F73B]" aria-hidden="true" />
              <span>Time Period</span>
            </div>

            <div className="flex flex-wrap gap-2">
              {TIME_SCOPE_OPTIONS.map((opt) => {
                const active = timeScope === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTimeScope(opt.id)}
                    aria-pressed={active}
                    className={`h-9 px-3.5 rounded-full text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#111114] text-[#E5F73B] border-zinc-900 dark:bg-[#E5F73B] dark:text-[#09090B] dark:border-[#E5F73B]'
                        : 'fl-nested text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-white/20'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Specific Month Picker */}
            {timeScope === 'specific_month' && (
              <div className="grid grid-cols-2 gap-3 pt-1 animate-panel-enter">
                <div>
                  <label
                    htmlFor="export-month-select"
                    className="block text-[11px] font-bold text-zinc-500 dark:text-zinc-400 mb-1"
                  >
                    Month
                  </label>
                  <select
                    id="export-month-select"
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-[18px] fl-nested text-[16px] sm:text-xs font-semibold text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B] cursor-pointer"
                  >
                    {MONTH_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="export-year-select"
                    className="block text-[11px] font-bold text-zinc-500 dark:text-zinc-400 mb-1"
                  >
                    Year
                  </label>
                  <select
                    id="export-year-select"
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-[18px] fl-nested font-mono text-[16px] sm:text-xs font-bold text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B] cursor-pointer"
                  >
                    {yearOptions.map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Custom Date Range Pickers */}
            {timeScope === 'custom_range' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 animate-panel-enter">
                <div>
                  <label
                    htmlFor="export-start-date"
                    className="block text-[11px] font-bold text-zinc-500 dark:text-zinc-400 mb-1"
                  >
                    Start Date
                  </label>
                  <input
                    id="export-start-date"
                    type="date"
                    value={customStart}
                    onChange={(e) => setCustomStart(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-[18px] fl-nested font-mono text-[16px] sm:text-xs font-semibold text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="export-end-date"
                    className="block text-[11px] font-bold text-zinc-500 dark:text-zinc-400 mb-1"
                  >
                    End Date
                  </label>
                  <input
                    id="export-end-date"
                    type="date"
                    value={customEnd}
                    onChange={(e) => setCustomEnd(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-[18px] fl-nested font-mono text-[16px] sm:text-xs font-semibold text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 3. Platform / Brand Filter */}
          <div className="space-y-2">
            <label
              htmlFor="export-brand-select"
              className="flex items-center gap-1.5 text-xs font-bold text-zinc-500 dark:text-zinc-400 tracking-wide"
            >
              <Filter className="w-3.5 h-3.5 text-[#7A8700] dark:text-[#E5F73B]" aria-hidden="true" />
              <span>Platform / Brand</span>
            </label>
            <select
              id="export-brand-select"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="w-full h-11 px-3.5 rounded-[18px] fl-nested text-[16px] sm:text-xs font-semibold text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B] cursor-pointer"
            >
              <option value="All">All Brands</option>
              {brands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          {/* 4. Optional Duration Filter */}
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-500 dark:text-zinc-400 tracking-wide">
              <Clock className="w-3.5 h-3.5 text-[#7A8700] dark:text-[#E5F73B]" aria-hidden="true" />
              <span>Duration Filter (Optional)</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setUseDurationFilter(false)}
                aria-pressed={!useDurationFilter}
                className={`h-10 px-3.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  !useDurationFilter
                    ? 'bg-[#111114] text-[#E5F73B] border-zinc-900 dark:bg-[#E5F73B] dark:text-[#09090B] dark:border-[#E5F73B]'
                    : 'fl-nested text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-white/20'
                }`}
              >
                Any Duration
              </button>
              <button
                type="button"
                onClick={() => setUseDurationFilter(true)}
                aria-pressed={useDurationFilter}
                className={`h-10 px-3.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  useDurationFilter
                    ? 'bg-[#111114] text-[#E5F73B] border-zinc-900 dark:bg-[#E5F73B] dark:text-[#09090B] dark:border-[#E5F73B]'
                    : 'fl-nested text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-white/20'
                }`}
              >
                Particular Duration Range
              </button>
            </div>

            {useDurationFilter && (
              <div className="grid grid-cols-2 gap-3 pt-1 animate-panel-enter">
                <div>
                  <label
                    htmlFor="export-min-duration"
                    className="block text-[11px] font-bold text-zinc-500 dark:text-zinc-400 mb-1"
                  >
                    Min Duration (mins)
                  </label>
                  <input
                    id="export-min-duration"
                    type="number"
                    min={0}
                    step={0.5}
                    inputMode="decimal"
                    value={minDurationMin}
                    onChange={(e) => setMinDurationMin(e.target.value)}
                    placeholder="e.g. 5"
                    className="w-full h-11 px-3.5 rounded-[18px] fl-nested font-mono text-[16px] sm:text-sm font-bold tabular-nums text-zinc-950 dark:text-white placeholder:font-sans placeholder:font-normal placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="export-max-duration"
                    className="block text-[11px] font-bold text-zinc-500 dark:text-zinc-400 mb-1"
                  >
                    Max Duration (mins)
                  </label>
                  <input
                    id="export-max-duration"
                    type="number"
                    min={0}
                    step={0.5}
                    inputMode="decimal"
                    value={maxDurationMin}
                    onChange={(e) => setMaxDurationMin(e.target.value)}
                    placeholder="e.g. 20"
                    className="w-full h-11 px-3.5 rounded-[18px] fl-nested font-mono text-[16px] sm:text-sm font-bold tabular-nums text-zinc-950 dark:text-white placeholder:font-sans placeholder:font-normal placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 5. Live Match Preview Card */}
          <div
            data-testid="export-live-preview"
            className="rounded-2xl p-4 bg-[#111114] dark:bg-[#191920] text-white border border-zinc-800 dark:border-white/[0.08] space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-zinc-400">
                Export Preview · {scopeMeta.rangeLabel}
              </span>
              <span className="font-mono text-[#E5F73B] font-semibold truncate max-w-[240px]">
                {previewFilename}
              </span>
            </div>

            {matchingLogs.length > 0 ? (
              <div className="flex flex-wrap items-baseline justify-between gap-3 pt-1">
                <div className="font-mono text-2xl font-bold text-white tabular-nums">
                  {formatFullDuration(matchSummary.totalSeconds)}
                </div>
                <div className="font-mono text-xs text-zinc-300 tabular-nums">
                  <span className="text-[#E5F73B] font-bold">{matchSummary.logCount}</span>{' '}
                  {matchSummary.logCount === 1 ? 'entry' : 'entries'} ·{' '}
                  <span className="text-white font-bold">{matchSummary.episodeCount}</span>{' '}
                  {matchSummary.episodeCount === 1 ? 'episode' : 'episodes'}
                </div>
              </div>
            ) : (
              <p className="text-xs text-amber-300/95 font-medium pt-0.5">
                No logged entries match these filters. Try broadening the date range, brand, or duration filter.
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-zinc-400">
              <span className="px-2.5 py-0.5 rounded-full bg-white/[0.06] text-zinc-200 font-medium">
                {scopeMeta.brandLabel}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-white/[0.06] text-zinc-200 font-medium">
                {scopeMeta.durationLabel}
              </span>
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="px-6 py-4 border-t border-zinc-200/80 dark:border-white/[0.08]">
          <SignaturePillButton
            label={ctaLabel}
            onClick={() => void handleDownload()}
            disabled={matchingLogs.length === 0 || isExporting}
            icon="arrow"
          />
        </div>
      </div>
    </div>
  );
};
