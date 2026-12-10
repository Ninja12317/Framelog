import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Clock,
  Plus,
  SlidersHorizontal,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type {
  EpisodeDraft,
  WorkLog,
  WorkLogDraft,
  WorkLogValidationErrors,
} from '../types/workLog';
import {
  calculateDaySummary,
  clampMinutes,
  clampSeconds,
  formatReadableDate,
  formatShortDayLabel,
  formatShortDuration,
  getShowSuggestions,
  shiftIsoDays,
  sumEpisodesDuration,
  validateWorkLogDraft,
} from '../utils/metrics';
import {
  findCloneSetupSource,
  getRecentShowQuickFills,
  getYesterdayIstIso,
  incrementEpisodeLabel,
  type RecentShowQuickFill,
} from '../utils/episodeUtils';
import { generateUid } from '../services/firestoreService';
import { formatSavedDelta } from '../utils/motionPhysics';
import {
  adjustDurationByDelta,
  type ParsedWorkLogResult,
} from '../utils/quickTextParser';
import type { ParsedVideoClipResult } from '../utils/videoMetadataReader';
import { useMotionPreference } from '../hooks/useMotionPreference';
import { SparkAccent } from './BrandIcons';

const loadFastInputSheet = () =>
  import('./FastInputSheet').then((m) => ({ default: m.FastInputSheet }));
const LazyFastInputSheet = lazy(loadFastInputSheet);

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface BatchLogSaveResult {
  ok: boolean;
  savedIds: string[];
  episodeCount: number;
  dateCount: number;
}

interface LogWorkViewProps {
  logs: WorkLog[];
  brands: string[];
  todayIso: string;
  editingLog: WorkLog | null;
  inSheet?: boolean;
  onAddBrand: (newBrand: string) => Promise<void>;
  onSubmit: (draft: WorkLogDraft, editingId: string | null) => Promise<boolean>;
  onBatchCreateLogs?: (entries: ParsedWorkLogResult[]) => Promise<BatchLogSaveResult>;
  onCancel: () => void;
  onCelebrationDone?: () => void;
  onNotify?: (message: string, action?: ToastAction) => void;
}

interface EpisodeRowState {
  id: string;
  episodeNo: string;
  durationMin: string;
  durationSec: string;
}

function makeEmptyRow(suggestedEpisodeNo = ''): EpisodeRowState {
  return {
    id: generateUid('ep'),
    episodeNo: suggestedEpisodeNo,
    durationMin: '',
    durationSec: '',
  };
}

export const LogWorkView: React.FC<LogWorkViewProps> = ({
  logs,
  brands,
  todayIso,
  editingLog,
  inSheet = false,
  onAddBrand,
  onSubmit,
  onBatchCreateLogs,
  onCancel,
  onCelebrationDone,
  onNotify,
}) => {
  const { isReducedMotion, triggerHaptic } = useMotionPreference();
  const yesterdayIso = useMemo(() => shiftIsoDays(todayIso, -1), [todayIso]);

  const [date, setDate] = useState(editingLog?.date ?? todayIso);
  const [brand, setBrand] = useState(editingLog?.brand ?? (brands[0] ?? 'KukuFM'));
  const [show, setShow] = useState(editingLog?.show ?? '');
  const [episodeRows, setEpisodeRows] = useState<EpisodeRowState[]>(() =>
    editingLog && editingLog.episodes.length > 0
      ? editingLog.episodes.map((ep) => ({
          id: ep.id,
          episodeNo: ep.episodeNo,
          durationMin: String(ep.durationMin),
          durationSec: String(ep.durationSec),
        }))
      : [makeEmptyRow()]
  );

  // Strictly writable free-text fields (NO number steppers)
  const [creations, setCreations] = useState(editingLog?.creations ?? '');
  const [corrections, setCorrections] = useState(editingLog?.corrections ?? '');
  const [extraCorrections, setExtraCorrections] = useState(editingLog?.extraCorrections ?? '');
  const [description, setDescription] = useState(editingLog?.description ?? '');

  const [addingBrand, setAddingBrand] = useState(false);
  const [newBrandName, setNewBrandName] = useState('');
  const [showDropdownOpen, setShowDropdownOpen] = useState(false);
  const [errors, setErrors] = useState<WorkLogValidationErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [quickFillFlash, setQuickFillFlash] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [savedDeltaText, setSavedDeltaText] = useState('');
  const [celebrationKey, setCelebrationKey] = useState(0);
  const [fastInputOpen, setFastInputOpen] = useState(false);
  const [tapPadOpen, setTapPadOpen] = useState(false);
  const [activeEpisodeIdx, setActiveEpisodeIdx] = useState(0);

  const dateInputRef = useRef<HTMLInputElement>(null);
  const firstMinInputRef = useRef<HTMLInputElement | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const celebrationTimerRef = useRef<number | null>(null);
  const dropdownBlurTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) {
        window.clearTimeout(flashTimerRef.current);
      }
      if (celebrationTimerRef.current) {
        window.clearTimeout(celebrationTimerRef.current);
      }
      if (dropdownBlurTimerRef.current) {
        window.clearTimeout(dropdownBlurTimerRef.current);
      }
    };
  }, []);

  // Quietly prefetch FastInputSheet chunk on idle when logging new work
  useEffect(() => {
    if (editingLog || inSheet) return;
    const prefetch = () => {
      void loadFastInputSheet();
    };
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(prefetch, { timeout: 1800 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(prefetch, 700);
    return () => window.clearTimeout(timer);
  }, [editingLog, inSheet]);

  useEffect(() => {
    if (editingLog) {
      setDate(editingLog.date);
      setBrand(editingLog.brand);
      setShow(editingLog.show);
      setEpisodeRows(
        editingLog.episodes.length > 0
          ? editingLog.episodes.map((ep) => ({
              id: ep.id,
              episodeNo: ep.episodeNo,
              durationMin: String(ep.durationMin),
              durationSec: String(ep.durationSec),
            }))
          : [makeEmptyRow()]
      );
      setCreations(editingLog.creations);
      setCorrections(editingLog.corrections);
      setExtraCorrections(editingLog.extraCorrections);
      setDescription(editingLog.description);
    } else {
      setDate(todayIso);
      setBrand(brands[0] ?? 'KukuFM');
      setShow('');
      setEpisodeRows([makeEmptyRow()]);
      setCreations('');
      setCorrections('');
      setExtraCorrections('');
      setDescription('');
    }
    setErrors({});
  }, [editingLog, todayIso, brands]);

  const parsedEpisodeDrafts: EpisodeDraft[] = useMemo(
    () =>
      episodeRows.map((row) => ({
        id: row.id,
        episodeNo: row.episodeNo,
        durationMin: row.durationMin === '' ? 0 : clampMinutes(Number.parseInt(row.durationMin, 10)),
        durationSec: row.durationSec === '' ? 0 : clampSeconds(Number.parseInt(row.durationSec, 10)),
      })),
    [episodeRows]
  );

  const entryTotalSeconds = useMemo(
    () => sumEpisodesDuration(parsedEpisodeDrafts),
    [parsedEpisodeDrafts]
  );

  // Other saved logs on the currently selected date (excluding the one being edited)
  const existingDaySummary = useMemo(
    () => calculateDaySummary(logs, date, editingLog?.id ?? null),
    [logs, date, editingLog?.id]
  );

  const combinedFullDaySeconds = existingDaySummary.totalSeconds + entryTotalSeconds;

  const showSuggestions = useMemo(
    () => getShowSuggestions(logs, brand, show),
    [logs, brand, show]
  );

  const yesterdayIstIso = useMemo(() => getYesterdayIstIso(), []);

  const recentShowChips = useMemo(() => getRecentShowQuickFills(logs, 5), [logs]);

  const cloneSetupSource = useMemo(
    () => findCloneSetupSource(logs, yesterdayIstIso),
    [logs, yesterdayIstIso]
  );

  const displayBrands = useMemo(() => {
    const trimmed = brand.trim();
    if (!trimmed) return brands;
    const exists = brands.some((b) => b.toLowerCase() === trimmed.toLowerCase());
    return exists ? brands : [...brands, trimmed];
  }, [brands, brand]);

  const resolveBrandCasing = (targetBrand: string): string => {
    const trimmed = targetBrand.trim();
    return brands.find((b) => b.toLowerCase() === trimmed.toLowerCase()) ?? trimmed;
  };

  const triggerQuickFillFeedback = () => {
    triggerHaptic(10);
    setQuickFillFlash(true);
    if (flashTimerRef.current) {
      window.clearTimeout(flashTimerRef.current);
    }
    flashTimerRef.current = window.setTimeout(() => {
      setQuickFillFlash(false);
    }, 700);
  };

  const handleSelectQuickFillChip = (chip: RecentShowQuickFill) => {
    setBrand(resolveBrandCasing(chip.brand));
    setShow(chip.show);
    setShowDropdownOpen(false);
    setEpisodeRows([makeEmptyRow(chip.nextEp)]);
    setCreations('');
    setCorrections('');
    setExtraCorrections('');
    setDescription('');
    setErrors({});
    triggerQuickFillFeedback();
  };

  const handleCloneSetup = () => {
    if (!cloneSetupSource) return;
    setDate(todayIso);
    setBrand(resolveBrandCasing(cloneSetupSource.sourceLog.brand));
    setShow(cloneSetupSource.sourceLog.show.trim());
    setShowDropdownOpen(false);
    setEpisodeRows([makeEmptyRow(cloneSetupSource.nextEp)]);
    setActiveEpisodeIdx(0);
    setCreations('');
    setCorrections('');
    setExtraCorrections('');
    setDescription('');
    setErrors({});
    triggerQuickFillFeedback();
    window.requestAnimationFrame(() => {
      firstMinInputRef.current?.focus();
      firstMinInputRef.current?.select();
    });
  };

  const handleApplyVideoClips = (clips: ParsedVideoClipResult[]) => {
    if (clips.length === 0) return;
    const firstHintBrand = clips.find((c) => c.matchedBrand)?.matchedBrand;
    const firstHintShow = clips.find((c) => c.matchedShow)?.matchedShow;
    if (firstHintBrand) setBrand(resolveBrandCasing(firstHintBrand));
    if (firstHintShow) setShow(firstHintShow);

    setEpisodeRows(
      clips.map((clip) => ({
        id: generateUid('ep'),
        episodeNo: clip.episodeNo,
        durationMin: String(clip.durationMin),
        durationSec: String(clip.durationSec),
      }))
    );
    setActiveEpisodeIdx(0);
    setErrors({});
    triggerQuickFillFeedback();
    onNotify?.(
      `Filled ${clips.length} ${clips.length === 1 ? 'episode' : 'episodes'} from local video.`
    );
  };

  const handleApplyParsedText = (
    parsed: ParsedWorkLogResult,
    source: 'clipboard' | 'paste' | 'voice' | 'screenshot'
  ) => {
    // Capture previous form snapshot for 1-tap Undo
    const prevSnapshot = {
      date,
      brand,
      show,
      episodeRows: episodeRows.map((r) => ({ ...r })),
      creations,
      corrections,
      extraCorrections,
      description,
    };

    if (parsed.dateExplicit && parsed.date) {
      setDate(parsed.date);
    }
    if (parsed.brand) {
      setBrand(resolveBrandCasing(parsed.brand));
    }
    if (parsed.show) {
      setShow(parsed.show);
    }
    if (parsed.episodes.length > 0) {
      setEpisodeRows(
        parsed.episodes.map((ep) => ({
          id: generateUid('ep'),
          episodeNo: ep.episodeNo,
          durationMin: String(ep.durationMin),
          durationSec: String(ep.durationSec),
        }))
      );
      setActiveEpisodeIdx(0);
    }
    if (parsed.creations !== undefined) setCreations(parsed.creations);
    if (parsed.corrections !== undefined) setCorrections(parsed.corrections);
    if (parsed.extraCorrections !== undefined) setExtraCorrections(parsed.extraCorrections);
    if (parsed.description !== undefined) setDescription(parsed.description);

    setErrors({});
    triggerQuickFillFeedback();

    const restorePrevious = () => {
      setDate(prevSnapshot.date);
      setBrand(prevSnapshot.brand);
      setShow(prevSnapshot.show);
      setEpisodeRows(prevSnapshot.episodeRows);
      setCreations(prevSnapshot.creations);
      setCorrections(prevSnapshot.corrections);
      setExtraCorrections(prevSnapshot.extraCorrections);
      setDescription(prevSnapshot.description);
    };

    if (source === 'clipboard') {
      onNotify?.('Auto-filled from clipboard', {
        label: 'Undo',
        onClick: restorePrevious,
      });
    } else if (source === 'screenshot') {
      onNotify?.('Filled from screenshot', {
        label: 'Undo',
        onClick: restorePrevious,
      });
    } else if (source === 'voice') {
      onNotify?.('Filled from voice log', {
        label: 'Undo',
        onClick: restorePrevious,
      });
    } else {
      onNotify?.('Parsed & applied text', {
        label: 'Undo',
        onClick: restorePrevious,
      });
    }
  };

  const safeActiveIdx = Math.min(activeEpisodeIdx, Math.max(0, episodeRows.length - 1));

  const applyTapPadDurationPreset = (mins: number, secs: number) => {
    setEpisodeRows((prev) => {
      const idx = Math.min(activeEpisodeIdx, Math.max(0, prev.length - 1));
      if (!prev[idx]) return prev;
      return prev.map((row, i) =>
        i === idx
          ? { ...row, durationMin: String(mins), durationSec: String(secs) }
          : row
      );
    });
    setErrors((prev) => ({ ...prev, episodes: undefined }));
    triggerHaptic(8);
  };

  const applyTapPadDelta = (deltaSeconds: number) => {
    setEpisodeRows((prev) => {
      const idx = Math.min(activeEpisodeIdx, Math.max(0, prev.length - 1));
      const target = prev[idx];
      if (!target) return prev;
      const curMin = target.durationMin === '' ? 0 : Number.parseInt(target.durationMin, 10) || 0;
      const curSec = target.durationSec === '' ? 0 : Number.parseInt(target.durationSec, 10) || 0;
      const next = adjustDurationByDelta(curMin, curSec, deltaSeconds);
      return prev.map((row, i) =>
        i === idx
          ? {
              ...row,
              durationMin: String(next.durationMin),
              durationSec: String(next.durationSec),
            }
          : row
      );
    });
    setErrors((prev) => ({ ...prev, episodes: undefined }));
    triggerHaptic(8);
  };

  const handleAddEpisodeRow = () => {
    const lastRow = episodeRows[episodeRows.length - 1];
    const nextSuggestion = lastRow ? incrementEpisodeLabel(lastRow.episodeNo) : '';
    setEpisodeRows((prev) => {
      const next = [...prev, makeEmptyRow(nextSuggestion)];
      setActiveEpisodeIdx(next.length - 1);
      return next;
    });
    setErrors((prev) => ({ ...prev, episodes: undefined }));
  };

  const handleRemoveEpisodeRow = (id: string) => {
    setEpisodeRows((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((r) => r.id !== id);
      setActiveEpisodeIdx((idx) => Math.min(idx, next.length - 1));
      return next;
    });
  };

  const updateEpisodeRow = (id: string, patch: Partial<EpisodeRowState>) => {
    setEpisodeRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row))
    );
    setErrors((prev) => ({ ...prev, episodes: undefined }));
  };

  const handleSaveNewBrand = async () => {
    const trimmed = newBrandName.trim();
    if (!trimmed) return;
    await onAddBrand(trimmed);
    setBrand(trimmed);
    setNewBrandName('');
    setAddingBrand(false);
    setErrors((prev) => ({ ...prev, brand: undefined }));
  };

  const resetNewDraftFields = () => {
    setDate(todayIso);
    setEpisodeRows([makeEmptyRow()]);
    setCreations('');
    setCorrections('');
    setExtraCorrections('');
    setDescription('');
    setErrors({});
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || celebrating) return;

    const draft: WorkLogDraft = {
      date,
      brand,
      show,
      episodes: parsedEpisodeDrafts,
      creations,
      corrections,
      extraCorrections,
      description,
    };

    const validationErrors = validateWorkLogDraft(draft);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const durationToCelebrate = entryTotalSeconds;
    const wasEditing = Boolean(editingLog);
    setSubmitting(true);
    try {
      const ok = await onSubmit(draft, editingLog ? editingLog.id : null);
      if (ok) {
        triggerHaptic([12, 40, 12]);
        setSavedDeltaText(formatSavedDelta(durationToCelebrate));
        setCelebrationKey((k) => k + 1);
        setCelebrating(true);

        if (celebrationTimerRef.current) {
          window.clearTimeout(celebrationTimerRef.current);
        }

        const holdMs = isReducedMotion ? 850 : 1100;
        celebrationTimerRef.current = window.setTimeout(() => {
          setCelebrating(false);
          if (!wasEditing) {
            resetNewDraftFields();
          }
          onCelebrationDone?.();
        }, holdMs);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={inSheet ? 'space-y-4' : 'max-w-3xl mx-auto space-y-6'}>
      {/* Header (hidden when rendered inside native Edit Log BottomSheet) */}
      {!inSheet ? (
        <header>
          <div className="flex items-center justify-between gap-2 mb-3">
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to Dashboard</span>
            </button>

            {!editingLog && (
              <button
                type="button"
                data-testid="fast-input-button"
                onClick={() => setFastInputOpen(true)}
                className="h-9 px-3.5 rounded-full fl-nested hover:border-zinc-400 dark:hover:border-[#E5F73B]/65 inline-flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-zinc-100 hover:text-zinc-950 dark:hover:text-[#E5F73B] transition-colors cursor-pointer shrink-0"
              >
                <Zap className="w-3.5 h-3.5 text-[#5F6E00] dark:text-[#E5F73B]" aria-hidden="true" />
                <span>Fast Input</span>
              </button>
            )}
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-950 dark:text-white leading-tight">
            {editingLog ? 'Edit Your ' : 'Log Your '}
            <span className="relative inline-block text-zinc-950 dark:text-[#E5F73B]">
              <SparkAccent className="w-6 h-5 absolute -top-4 -right-5 pointer-events-none" />
              <span className="dark:text-[#E5F73B] underline decoration-[#E5F73B] decoration-4 underline-offset-4 dark:no-underline">
                Work
              </span>
            </span>
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400 font-medium">
            {editingLog
              ? `Updating ${editingLog.show} · ${formatReadableDate(editingLog.date)}`
              : 'Record your creative flow'}
          </p>
        </header>
      ) : (
        editingLog && (
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Updating <span className="font-bold text-zinc-900 dark:text-zinc-200">{editingLog.show}</span> ·{' '}
            {formatReadableDate(editingLog.date)}
          </p>
        )
      )}

      <form onSubmit={handleFormSubmit} noValidate className="space-y-4">
        {/* 1. DATE CARD */}
        <section className="fl-card p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="worklog-date"
              className="text-[11px] uppercase tracking-wider font-semibold text-zinc-500 dark:text-zinc-400"
            >
              Date
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setDate(todayIso);
                  setErrors((prev) => ({ ...prev, date: undefined }));
                }}
                className={`h-8 px-3.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  date === todayIso
                    ? 'bg-[#E5F73B] text-[#09090B] border-[#E5F73B]'
                    : 'fl-nested text-zinc-600 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-white/20'
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => {
                  setDate(yesterdayIso);
                  setErrors((prev) => ({ ...prev, date: undefined }));
                }}
                className={`h-8 px-3.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  date === yesterdayIso
                    ? 'bg-[#E5F73B] text-[#09090B] border-[#E5F73B]'
                    : 'fl-nested text-zinc-600 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-white/20'
                }`}
              >
                Yesterday
              </button>
            </div>
          </div>

          <div className="relative flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (dateInputRef.current?.showPicker) {
                  dateInputRef.current.showPicker();
                } else {
                  dateInputRef.current?.focus();
                  dateInputRef.current?.click();
                }
              }}
              className="flex-1 min-w-0 h-12 px-4 rounded-[18px] fl-nested hover:border-zinc-400 dark:hover:border-[#E5F73B]/60 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2.5 min-w-0">
                <Calendar className="w-4 h-4 text-[#7A8700] dark:text-[#E5F73B] shrink-0" aria-hidden="true" />
                <span className="font-mono text-sm sm:text-[15px] font-semibold text-zinc-950 dark:text-white tabular-nums truncate">
                  {formatReadableDate(date)}
                </span>
              </span>
              <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 shrink-0">
                Pick date
              </span>
            </button>

            <input
              ref={dateInputRef}
              id="worklog-date"
              type="date"
              value={date}
              onChange={(e) => {
                if (e.target.value) {
                  setDate(e.target.value);
                  setErrors((prev) => ({ ...prev, date: undefined }));
                }
              }}
              aria-label="Custom work log date"
              className="h-12 px-3.5 rounded-[18px] fl-nested font-mono text-[16px] sm:text-xs font-semibold text-zinc-700 dark:text-zinc-200 focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B] w-full sm:w-[152px] shrink-0"
            />
          </div>
          {errors.date && (
            <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
              {errors.date}
            </p>
          )}
        </section>

        {/* 2. BRAND / PLATFORM + 3. SHOW */}
        <section className="fl-card p-4 sm:p-5 space-y-5">
          {/* Brand Pills */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wider font-semibold text-zinc-500 dark:text-zinc-400">
                Brand / Platform
              </span>
              {errors.brand && (
                <span role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                  {errors.brand}
                </span>
              )}
            </div>

            <div data-no-swipe="true" className="flex flex-wrap items-center gap-2">
              {displayBrands.map((b) => {
                const selected = brand.toLowerCase() === b.toLowerCase();
                return (
                  <button
                    key={b}
                    type="button"
                    onClick={() => {
                      setBrand(b);
                      setErrors((prev) => ({ ...prev, brand: undefined }));
                    }}
                    aria-pressed={selected}
                    className={`h-10 px-4 rounded-full text-xs sm:text-[13px] font-semibold border transition-all duration-150 cursor-pointer whitespace-nowrap ${
                      selected
                        ? 'bg-[#E5F73B] text-[#09090B] border-[#E5F73B] shadow-xs'
                        : 'fl-nested text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-white/20 hover:text-zinc-950 dark:hover:text-white'
                    }`}
                  >
                    {b}
                  </button>
                );
              })}

              {!addingBrand ? (
                <button
                  type="button"
                  onClick={() => setAddingBrand(true)}
                  className="h-10 px-4 rounded-full text-xs sm:text-[13px] font-semibold border border-dashed border-zinc-300 dark:border-white/20 text-zinc-600 dark:text-zinc-300 hover:border-zinc-900 dark:hover:border-[#E5F73B] hover:text-zinc-950 dark:hover:text-[#E5F73B] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add Brand</span>
                </button>
              ) : (
                <div className="inline-flex items-center gap-1.5 p-1 rounded-full fl-nested border-zinc-400 dark:border-[#E5F73B]/60">
                  <input
                    type="text"
                    value={newBrandName}
                    onChange={(e) => setNewBrandName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleSaveNewBrand();
                      } else if (e.key === 'Escape') {
                        setAddingBrand(false);
                        setNewBrandName('');
                      }
                    }}
                    placeholder="New platform..."
                    aria-label="New brand name"
                    autoFocus
                    maxLength={24}
                    className="h-8 w-36 bg-transparent px-3 text-[16px] sm:text-xs font-medium text-zinc-950 dark:text-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSaveNewBrand()}
                    aria-label="Save new brand"
                    className="w-8 h-8 rounded-full bg-[#E5F73B] text-[#09090B] flex items-center justify-center hover:bg-[#D8EB2B] cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingBrand(false);
                      setNewBrandName('');
                    }}
                    aria-label="Cancel adding brand"
                    className="w-8 h-8 rounded-full text-zinc-500 hover:text-zinc-950 dark:hover:text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Show Input with Smart Autocomplete */}
          <div className="relative space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="worklog-show"
                className="text-[11px] uppercase tracking-wider font-semibold text-zinc-500 dark:text-zinc-400"
              >
                Show
              </label>
              {errors.show && (
                <span role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                  {errors.show}
                </span>
              )}
            </div>

            <input
              id="worklog-show"
              type="text"
              value={show}
              onFocus={() => setShowDropdownOpen(true)}
              onBlur={() => {
                if (dropdownBlurTimerRef.current) {
                  window.clearTimeout(dropdownBlurTimerRef.current);
                }
                dropdownBlurTimerRef.current = window.setTimeout(() => {
                  setShowDropdownOpen(false);
                  dropdownBlurTimerRef.current = null;
                }, 150);
              }}
              onChange={(e) => {
                setShow(e.target.value);
                setShowDropdownOpen(true);
                setErrors((prev) => ({ ...prev, show: undefined }));
              }}
              placeholder="e.g., Rahasya Nagar, Mahabharat AI..."
              autoComplete="off"
              className={`w-full h-12 px-4 rounded-[18px] fl-nested text-[16px] sm:text-sm font-semibold text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none transition-all duration-200 ${
                errors.show
                  ? 'border-red-500 focus:border-red-500'
                  : quickFillFlash
                  ? 'border-[#5F6E00] dark:border-[#E5F73B] ring-2 ring-[#5F6E00]/35 dark:ring-[#E5F73B]/45'
                  : 'focus:border-zinc-900 dark:focus:border-[#E5F73B]'
              }`}
            />

            {showDropdownOpen && showSuggestions.length > 0 && (
              <div
                role="listbox"
                aria-label="Previously logged shows"
                className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 rounded-2xl bg-white dark:bg-[#19191F] border border-zinc-200 dark:border-white/12 shadow-xl p-1.5 space-y-0.5"
              >
                <div className="px-3 py-1 text-[11px] font-medium text-zinc-400">
                  Recent shows {brand ? `· ${brand} prioritized` : ''}
                </div>
                {showSuggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    role="option"
                    aria-selected={show.toLowerCase() === suggestion.toLowerCase()}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setShow(suggestion);
                      setShowDropdownOpen(false);
                      setErrors((prev) => ({ ...prev, show: undefined }));
                    }}
                    className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06] hover:text-zinc-950 dark:hover:text-[#E5F73B] transition-colors cursor-pointer"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 4. EPISODE NO. & DURATION (MULTI-EPISODE DYNAMIC BUILDER) */}
        <section className="fl-card p-3.5 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-[11px] uppercase tracking-wider font-semibold text-zinc-500 dark:text-zinc-400">
                  Episodes &amp; Durations
                </h2>
                <button
                  type="button"
                  data-testid="tap-pad-toggle"
                  aria-expanded={tapPadOpen}
                  aria-label="Toggle Tap Pad quick duration controls"
                  onClick={() => setTapPadOpen((v) => !v)}
                  className={`h-6 px-2.5 rounded-full text-[10px] font-bold border inline-flex items-center gap-1 transition-colors cursor-pointer ${
                    tapPadOpen
                      ? 'bg-[#E5F73B] text-[#09090B] border-[#E5F73B]'
                      : 'fl-nested text-zinc-600 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-[#E5F73B]/60'
                  }`}
                >
                  <SlidersHorizontal className="w-3 h-3" aria-hidden="true" />
                  <span>Tap Pad</span>
                </button>
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-500 mt-0.5">
                Log 1 episode or stack multiple episodes with separate MIN : SEC durations
              </p>
            </div>
            {errors.episodes && (
              <span role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                {errors.episodes}
              </span>
            )}
          </div>

          {/* HIDDEN CONTEXTUAL TAP PAD (OFF BY DEFAULT) */}
          {tapPadOpen && (
            <div
              data-testid="tap-pad-strip"
              className="rounded-[18px] fl-nested p-3 space-y-2.5 animate-panel-enter"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] uppercase tracking-wider font-bold text-zinc-500 dark:text-zinc-400">
                  Ep {safeActiveIdx + 1} Duration
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { label: '1:30', m: 1, s: 30 },
                    { label: '2:00', m: 2, s: 0 },
                    { label: '2:30', m: 2, s: 30 },
                    { label: '3:00', m: 3, s: 0 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => applyTapPadDurationPreset(preset.m, preset.s)}
                      className="h-7 px-2.5 rounded-full bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/10 hover:border-zinc-900 dark:hover:border-[#E5F73B] font-mono text-[11px] font-bold text-zinc-900 dark:text-white transition-colors cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => applyTapPadDelta(-10)}
                    className="h-7 px-2.5 rounded-full bg-[#111114] dark:bg-white/[0.08] text-white font-mono text-[11px] font-bold hover:bg-zinc-800 dark:hover:bg-white/[0.14] transition-colors cursor-pointer"
                  >
                    -10s
                  </button>
                  <button
                    type="button"
                    onClick={() => applyTapPadDelta(10)}
                    className="h-7 px-2.5 rounded-full bg-[#E5F73B] text-[#09090B] font-mono text-[11px] font-extrabold hover:bg-[#D8EB2B] transition-colors cursor-pointer"
                  >
                    +10s
                  </button>
                </div>
              </div>

              <div className="pt-2 border-t border-zinc-200/80 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5">
                  <span className="text-[10px] uppercase tracking-wider font-bold text-emerald-700 dark:text-emerald-300">
                    Creations
                  </span>
                  {(['0', '1', '2'] as const).map((val) => {
                    const active = (val === '0' && creations.trim() === '') || creations.trim() === val;
                    return (
                      <button
                        key={`cr-${val}`}
                        type="button"
                        aria-label={`Set creations to ${val}`}
                        onClick={() => {
                          setCreations(val === '0' ? '' : val);
                          triggerHaptic(8);
                        }}
                        className={`w-7 h-7 rounded-full font-mono text-[11px] font-bold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#E5F73B] text-[#09090B] border-[#E5F73B]'
                            : 'bg-white dark:bg-[#141418] text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-white/10'
                        }`}
                      >
                        {val}
                      </button>
                    );
                  })}
                </div>

                <div className="inline-flex items-center gap-1.5">
                  <span className="text-[10px] uppercase tracking-wider font-bold text-amber-700 dark:text-amber-300">
                    Corrections
                  </span>
                  {(['0', '1', '2'] as const).map((val) => {
                    const active = (val === '0' && corrections.trim() === '') || corrections.trim() === val;
                    return (
                      <button
                        key={`co-${val}`}
                        type="button"
                        aria-label={`Set corrections to ${val}`}
                        onClick={() => {
                          setCorrections(val === '0' ? '' : val);
                          triggerHaptic(8);
                        }}
                        className={`w-7 h-7 rounded-full font-mono text-[11px] font-bold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#E5F73B] text-[#09090B] border-[#E5F73B]'
                            : 'bg-white dark:bg-[#141418] text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-white/10'
                        }`}
                      >
                        {val}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <div data-testid="episode-builder-rows" data-no-swipe="true" className="space-y-2.5">
            {episodeRows.map((row, index) => (
              <div
                key={row.id}
                onFocus={() => setActiveEpisodeIdx(index)}
                className="p-2.5 sm:p-3.5 rounded-[18px] bg-zinc-50 dark:bg-white/[0.025] border border-zinc-200/80 dark:border-white/[0.07] flex items-end gap-1.5 sm:gap-2.5 min-w-0"
              >
                {/* Episode No. */}
                <div className="flex-1 min-w-0">
                  <label
                    htmlFor={`ep-no-${row.id}`}
                    className="block text-[10px] sm:text-[11px] uppercase tracking-wider font-semibold text-zinc-500 dark:text-zinc-400 mb-1 truncate"
                  >
                    Ep {index + 1} No.
                  </label>
                  <input
                    id={`ep-no-${row.id}`}
                    type="text"
                    value={row.episodeNo}
                    onChange={(e) => updateEpisodeRow(row.id, { episodeNo: e.target.value })}
                    placeholder={index === 0 ? 'Ep 14' : 'Ep 15'}
                    className={`w-full h-11 px-2.5 sm:px-3.5 rounded-[14px] fl-nested font-mono text-[16px] sm:text-sm font-semibold text-zinc-950 dark:text-white placeholder:font-sans placeholder:font-normal placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none transition-all duration-200 ${
                      index === 0 && quickFillFlash
                        ? 'border-[#5F6E00] dark:border-[#E5F73B] ring-2 ring-[#5F6E00]/35 dark:ring-[#E5F73B]/45'
                        : 'focus:border-zinc-900 dark:focus:border-[#E5F73B]'
                    }`}
                  />
                </div>

                {/* Duration MIN : SEC + Delete */}
                <div className="flex items-end gap-1 sm:gap-2 shrink-0">
                  <div className="w-[56px] sm:w-[76px]">
                    <label
                      htmlFor={`ep-min-${row.id}`}
                      className="block text-center text-[10px] uppercase tracking-wider font-mono font-semibold text-zinc-500 dark:text-zinc-400 mb-1"
                    >
                      MIN
                    </label>
                    <input
                      ref={index === 0 ? firstMinInputRef : undefined}
                      id={`ep-min-${row.id}`}
                      type="number"
                      min={0}
                      max={999}
                      inputMode="numeric"
                      value={row.durationMin}
                      onChange={(e) => {
                        const v = e.target.value;
                        updateEpisodeRow(row.id, {
                          durationMin:
                            v === '' ? '' : String(clampMinutes(Number.parseInt(v, 10))),
                        });
                      }}
                      placeholder="00"
                      aria-label={`Episode ${index + 1} minutes`}
                      className="w-full h-11 px-1 sm:px-2 rounded-[14px] fl-nested text-center font-mono text-[16px] sm:text-lg font-bold tabular-nums text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
                    />
                  </div>

                  <span className="font-mono text-base sm:text-xl font-bold text-zinc-400 dark:text-zinc-500 pb-2.5 select-none">
                    :
                  </span>

                  <div className="w-[56px] sm:w-[76px]">
                    <label
                      htmlFor={`ep-sec-${row.id}`}
                      className="block text-center text-[10px] uppercase tracking-wider font-mono font-semibold text-zinc-500 dark:text-zinc-400 mb-1"
                    >
                      SEC
                    </label>
                    <input
                      id={`ep-sec-${row.id}`}
                      type="number"
                      min={0}
                      max={59}
                      inputMode="numeric"
                      value={row.durationSec}
                      onChange={(e) => {
                        const v = e.target.value;
                        updateEpisodeRow(row.id, {
                          durationSec:
                            v === '' ? '' : String(clampSeconds(Number.parseInt(v, 10))),
                        });
                      }}
                      placeholder="00"
                      aria-label={`Episode ${index + 1} seconds`}
                      className="w-full h-11 px-1 sm:px-2 rounded-[14px] fl-nested text-center font-mono text-[16px] sm:text-lg font-bold tabular-nums text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
                    />
                  </div>

                  {episodeRows.length >= 2 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveEpisodeRow(row.id)}
                      aria-label={`Remove episode row ${index + 1}`}
                      className="w-9 sm:w-11 h-11 rounded-[14px] fl-nested hover:border-red-500/40 hover:bg-red-500/10 text-zinc-500 hover:text-red-600 dark:hover:text-red-400 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* + Add Another Episode Button */}
          <button
            type="button"
            onClick={handleAddEpisodeRow}
            className="h-10 px-4 rounded-full border border-dashed border-zinc-300 dark:border-white/20 hover:border-zinc-900 dark:hover:border-[#E5F73B] text-zinc-700 dark:text-zinc-200 hover:text-zinc-950 dark:hover:text-[#E5F73B] text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Another Episode</span>
          </button>

          {/* LIVE TOTAL DURATION FOOTER BAR */}
          <div className="pt-4 mt-1 border-t border-zinc-200/80 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-full bg-[#111114] dark:bg-[#E5F73B]/15 text-[#E5F73B] flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                  Entry Total:
                </span>
                <span
                  data-testid="entry-total-duration"
                  className="font-mono text-base sm:text-lg font-bold text-zinc-950 dark:text-[#E5F73B] tabular-nums"
                >
                  {formatShortDuration(entryTotalSeconds)}
                </span>
                <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                  ({episodeRows.length}{' '}
                  {episodeRows.length === 1 ? 'Episode' : 'Episodes'})
                </span>
              </div>
            </div>

            {existingDaySummary.logCount > 0 && (
              <div
                data-testid="full-day-total-preview"
                className="text-xs font-mono text-zinc-600 dark:text-zinc-400 tabular-nums"
              >
                Full Day Total ({formatShortDayLabel(date)}):{' '}
                <span className="font-bold text-zinc-950 dark:text-white">
                  {formatShortDuration(combinedFullDaySeconds)}
                </span>
              </div>
            )}
          </div>
        </section>

        {/* 5. CREATIVE & REVISION FREE-TEXT FIELDS (STRICTLY WRITABLE TEXT INPUTS) */}
        <section className="fl-card p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="text-[11px] uppercase tracking-wider font-semibold text-zinc-500 dark:text-zinc-400">
              Creative &amp; Revision Notes
            </h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-500 mt-0.5">
              All fields below are optional free-text logs for your production history &amp; reports
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5 min-w-0">
              <label
                htmlFor="worklog-creations"
                className="block text-[11px] uppercase tracking-wider font-semibold text-emerald-700 dark:text-emerald-300"
              >
                Creations
              </label>
              <textarea
                id="worklog-creations"
                rows={2}
                value={creations}
                onChange={(e) => {
                  setCreations(e.target.value);
                  setErrors((prev) => ({ ...prev, episodes: undefined }));
                }}
                placeholder="What did you create? e.g., 3 AI character scenes, intro hook, lip-sync pass..."
                className="w-full p-3.5 rounded-[18px] fl-nested text-[16px] sm:text-sm leading-relaxed text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B] resize-y transition-colors"
              />
            </div>

            <div className="space-y-1.5 min-w-0">
              <label
                htmlFor="worklog-corrections"
                className="block text-[11px] uppercase tracking-wider font-semibold text-amber-700 dark:text-amber-300"
              >
                Corrections
              </label>
              <textarea
                id="worklog-corrections"
                rows={2}
                value={corrections}
                onChange={(e) => {
                  setCorrections(e.target.value);
                  setErrors((prev) => ({ ...prev, episodes: undefined }));
                }}
                placeholder="Regular edits or fixes made..."
                className="w-full p-3.5 rounded-[18px] fl-nested text-[16px] sm:text-sm leading-relaxed text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B] resize-y transition-colors"
              />
            </div>

            <div className="space-y-1.5 min-w-0">
              <label
                htmlFor="worklog-extra-corrections"
                className="block text-[11px] uppercase tracking-wider font-semibold text-rose-700 dark:text-rose-300"
              >
                Extra Corrections
              </label>
              <textarea
                id="worklog-extra-corrections"
                rows={2}
                value={extraCorrections}
                onChange={(e) => {
                  setExtraCorrections(e.target.value);
                  setErrors((prev) => ({ ...prev, episodes: undefined }));
                }}
                placeholder="Extra client revisions or re-renders..."
                className="w-full p-3.5 rounded-[18px] fl-nested text-[16px] sm:text-sm leading-relaxed text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B] resize-y transition-colors"
              />
            </div>

            <div className="space-y-1.5 min-w-0">
              <label
                htmlFor="worklog-description"
                className="block text-[11px] uppercase tracking-wider font-semibold text-zinc-600 dark:text-zinc-300"
              >
                Description
              </label>
              <textarea
                id="worklog-description"
                rows={2}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setErrors((prev) => ({ ...prev, episodes: undefined }));
                }}
                placeholder="Overall workflow notes, AI tools used, remarks..."
                className="w-full p-3.5 rounded-[18px] fl-nested text-[16px] sm:text-sm leading-relaxed text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B] resize-y transition-colors"
              />
            </div>
          </div>
        </section>

        {/* 6. PRIMARY ACTION CTA WITH EPISODE-SAVED MICRO-CELEBRATION */}
        <div className="pt-2 relative flex items-center justify-center">
          {/* Floating Volt Delta Badge (+MM:SS) — skipped under Reduce Motion */}
          {celebrating && !isReducedMotion && savedDeltaText && (
            <div
              key={celebrationKey}
              data-testid="saved-delta-badge"
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 -top-3 z-20 px-3.5 py-1 rounded-full bg-[#111114] dark:bg-[#E5F73B] text-[#E5F73B] dark:text-[#09090B] border border-[#E5F73B]/50 dark:border-transparent font-mono text-sm font-extrabold tabular-nums shadow-[0_8px_24px_rgba(0,0,0,0.3)] animate-saved-delta whitespace-nowrap"
            >
              {savedDeltaText}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || celebrating}
            data-testid="log-submit-button"
            data-state={celebrating ? 'celebrating' : submitting ? 'submitting' : 'ready'}
            aria-live="polite"
            className={`group relative h-14 rounded-full font-bold text-[15px] tracking-tight flex items-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5F73B] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-100 dark:focus-visible:ring-offset-[#08080A] ${
              celebrating
                ? isReducedMotion
                  ? 'w-full justify-center bg-[#E5F73B] text-[#09090B] shadow-md'
                  : 'w-[156px] justify-center bg-[#E5F73B] text-[#09090B] shadow-[0_12px_32px_rgba(229,247,59,0.34)] transition-[width,background-color,color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
                : 'w-full justify-between pl-6 pr-2 bg-[#111114] text-white dark:bg-[#1E1E24] dark:text-white border border-zinc-800 dark:border-white/10 shadow-[0_12px_32px_rgba(0,0,0,0.18)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.45)] hover:bg-[#1A1A20] dark:hover:bg-[#26262E] disabled:opacity-60 transition-[width,background-color,color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
            }`}
          >
            {celebrating ? (
              isReducedMotion ? (
                <span className="inline-flex items-center gap-1.5 font-extrabold">
                  Saved ✓
                </span>
              ) : (
                <span className="inline-flex items-center gap-2 font-extrabold">
                  <svg
                    key={celebrationKey}
                    viewBox="0 0 24 24"
                    fill="none"
                    className="w-5 h-5 shrink-0"
                    aria-hidden="true"
                  >
                    <path
                      d="M5 12.5L9.5 17L19 7.5"
                      stroke="currentColor"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="animate-check-draw"
                    />
                  </svg>
                  <span>Saved</span>
                </span>
              )
            ) : (
              <>
                <span className="font-semibold">
                  {submitting
                    ? 'Saving...'
                    : editingLog
                    ? 'Update Episode Log'
                    : 'Save Episode Log'}
                </span>
                <span className="w-10 h-10 rounded-full bg-[#E5F73B] text-[#09090B] flex items-center justify-center transition-transform duration-150 group-hover:translate-x-0.5 shrink-0">
                  <ArrowRight className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
                </span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Fast Input Draggable Bottom Sheet (Lazy-loaded) */}
      {!editingLog && !inSheet && fastInputOpen && (
        <Suspense fallback={null}>
          <LazyFastInputSheet
            isOpen={fastInputOpen}
            onClose={() => setFastInputOpen(false)}
            logs={logs}
            brands={brands}
            todayIso={todayIso}
            recentShowChips={recentShowChips}
            cloneSetupSource={cloneSetupSource}
            onSelectQuickFillChip={handleSelectQuickFillChip}
            onCloneSetup={handleCloneSetup}
            onApplyVideoClips={handleApplyVideoClips}
            onApplyParsedText={handleApplyParsedText}
            onBatchCreateLogs={onBatchCreateLogs}
          />
        </Suspense>
      )}
    </div>
  );
};
