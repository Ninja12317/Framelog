import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  ClipboardPaste,
  CopyPlus,
  Film,
  History,
  Loader2,
  Mic,
  Square,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import type { WorkLog } from '../types/workLog';
import type { CloneSetupSource, RecentShowQuickFill } from '../utils/episodeUtils';
import { formatDurationClock, parseLocalIsoDate } from '../utils/metrics';
import {
  readMultipleVideoClips,
  type ParsedVideoClipResult,
} from '../utils/videoMetadataReader';
import {
  parseMultiDateQuickText,
  parseQuickWorkText,
  type ParsedWorkLogResult,
} from '../utils/quickTextParser';
import {
  compressImageForSubq,
  screenshotToLog,
  smartParseWithAi,
} from '../utils/subqClient';
import type { BatchLogSaveResult } from './LogWorkView';
import { useAiAssist } from '../hooks/useAiAssist';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useMotionPreference } from '../hooks/useMotionPreference';
import { BottomSheet } from './BottomSheet';

function formatShortDateBadge(iso?: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return 'Today';
  const d = parseLocalIsoDate(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function countUniqueEntryDates(entries: ParsedWorkLogResult[], fallbackDate: string): number {
  const dates = new Set(entries.map((e) => e.date || fallbackDate));
  return Math.max(1, dates.size);
}

function formatCompactEpisodeList(entry: ParsedWorkLogResult): string {
  if (entry.episodes.length === 0) {
    return entry.description || 'Logged update';
  }
  return entry.episodes
    .map((ep, idx) => {
      const label = ep.episodeNo || `Ep ${idx + 1}`;
      const clock = formatDurationClock(ep.durationMin * 60 + ep.durationSec);
      return `${label} (${clock})`;
    })
    .join(', ');
}

type FastToolView = 'grid' | 'video' | 'voice' | 'paste' | 'recent';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionInstanceLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtorLike = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtorLike | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtorLike;
    webkitSpeechRecognition?: SpeechRecognitionCtorLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

interface FastInputSheetProps {
  isOpen: boolean;
  onClose: () => void;
  logs: WorkLog[];
  brands: string[];
  todayIso: string;
  recentShowChips: RecentShowQuickFill[];
  cloneSetupSource: CloneSetupSource | null;
  onSelectQuickFillChip: (chip: RecentShowQuickFill) => void;
  onCloneSetup: () => void;
  onApplyVideoClips: (clips: ParsedVideoClipResult[]) => void;
  onApplyParsedText: (
    parsed: ParsedWorkLogResult,
    source: 'clipboard' | 'paste' | 'voice' | 'screenshot'
  ) => void;
  onBatchCreateLogs?: (entries: ParsedWorkLogResult[]) => Promise<BatchLogSaveResult>;
}

export const FastInputSheet: React.FC<FastInputSheetProps> = ({
  isOpen,
  onClose,
  logs,
  brands,
  todayIso,
  recentShowChips,
  cloneSetupSource,
  onSelectQuickFillChip,
  onCloneSetup,
  onApplyVideoClips,
  onApplyParsedText,
  onBatchCreateLogs,
}) => {
  const { isReducedMotion, triggerHaptic } = useMotionPreference();
  const { aiEnabled, toggleAiEnabled } = useAiAssist();
  const isOnline = useOnlineStatus();
  const [view, setView] = useState<FastToolView>('grid');
  const [savingBatch, setSavingBatch] = useState(false);

  // Screenshot-to-Log state
  const screenshotInputRef = useRef<HTMLInputElement | null>(null);
  const [screenshotBusy, setScreenshotBusy] = useState(false);
  const [screenshotError, setScreenshotError] = useState<string | null>(null);
  const [screenshotEntries, setScreenshotEntries] = useState<ParsedWorkLogResult[]>([]);
  const [screenshotFileName, setScreenshotFileName] = useState<string | null>(null);

  // Video Auto-Read state
  const videoFileInputRef = useRef<HTMLInputElement | null>(null);
  const [videoClips, setVideoClips] = useState<ParsedVideoClipResult[]>([]);
  const [readingVideos, setReadingVideos] = useState(false);

  // Voice Log state
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState<'en-IN' | 'hi-IN'>('en-IN');
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceHoldActive, setVoiceHoldActive] = useState(false);
  const [aiParsingVoice, setAiParsingVoice] = useState(false);
  const [voiceAiFallbackUsed, setVoiceAiFallbackUsed] = useState(false);
  const [aiVoiceState, setAiVoiceState] = useState<{
    text: string;
    parsed: ParsedWorkLogResult;
  } | null>(null);
  const latestVoiceTranscriptRef = useRef('');
  const lastVoiceReqTextRef = useRef('');
  const voiceParseSeqRef = useRef(0);
  const aiEnabledRef = useRef(aiEnabled);
  const isOnlineRef = useRef(isOnline);
  aiEnabledRef.current = aiEnabled;
  isOnlineRef.current = isOnline;

  // Quick Paste fallback state
  const [pasteText, setPasteText] = useState('');
  const [pasteNotice, setPasteNotice] = useState<string | null>(null);
  const [readingClipboard, setReadingClipboard] = useState(false);
  const [aiParsingPaste, setAiParsingPaste] = useState(false);
  const [pasteAiFallbackUsed, setPasteAiFallbackUsed] = useState(false);
  const [aiPasteState, setAiPasteState] = useState<{
    text: string;
    entries: ParsedWorkLogResult[];
  } | null>(null);
  const pasteParseSeqRef = useRef(0);

  const speechSupported = useMemo(() => Boolean(getSpeechRecognitionCtor()), []);

  const knownShows = useMemo(() => {
    const map = new Map<string, { brand: string; show: string }>();
    for (const log of logs) {
      const b = log.brand?.trim();
      const s = log.show?.trim();
      if (b && s) {
        const key = `${b.toLowerCase()}::${s.toLowerCase()}`;
        if (!map.has(key)) map.set(key, { brand: b, show: s });
      }
    }
    return Array.from(map.values());
  }, [logs]);

  const stopVoiceRecognition = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors if already ended
    }
    recognitionRef.current = null;
    setVoiceListening(false);
    setVoiceHoldActive(false);
  };

  useEffect(() => {
    if (!isOpen) {
      stopVoiceRecognition();
      setView('grid');
      setSavingBatch(false);
      setScreenshotBusy(false);
      setScreenshotError(null);
      setScreenshotEntries([]);
      setScreenshotFileName(null);
      setVideoClips([]);
      setReadingVideos(false);
      setVoiceTranscript('');
      latestVoiceTranscriptRef.current = '';
      lastVoiceReqTextRef.current = '';
      voiceParseSeqRef.current += 1;
      setAiParsingVoice(false);
      setVoiceAiFallbackUsed(false);
      setAiVoiceState(null);
      setVoiceError(null);
      setPasteText('');
      setPasteNotice(null);
      setReadingClipboard(false);
      pasteParseSeqRef.current += 1;
      setAiParsingPaste(false);
      setPasteAiFallbackUsed(false);
      setAiPasteState(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!aiEnabled) {
      voiceParseSeqRef.current += 1;
      pasteParseSeqRef.current += 1;
      setScreenshotEntries([]);
      setScreenshotError(null);
      setScreenshotBusy(false);
      setAiParsingVoice(false);
      setAiVoiceState(null);
      setVoiceAiFallbackUsed(false);
      setAiParsingPaste(false);
      setAiPasteState(null);
      setPasteAiFallbackUsed(false);
    }
  }, [aiEnabled]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const parsedVoicePreview = useMemo(
    () =>
      parseQuickWorkText(voiceTranscript, {
        knownBrands: brands,
        knownShows,
        todayIso,
      }),
    [voiceTranscript, brands, knownShows, todayIso]
  );

  const effectiveVoicePreview = useMemo(() => {
    const trimmed = voiceTranscript.trim();
    if (aiEnabled && aiVoiceState && aiVoiceState.text === trimmed) {
      return aiVoiceState.parsed;
    }
    return parsedVoicePreview;
  }, [aiEnabled, aiVoiceState, voiceTranscript, parsedVoicePreview]);

  const parsedPasteEntries = useMemo(
    () => parseMultiDateQuickText(pasteText, brands, knownShows, todayIso),
    [pasteText, brands, knownShows, todayIso]
  );

  const effectivePasteEntries = useMemo(() => {
    const trimmed = pasteText.trim();
    if (aiEnabled && aiPasteState && aiPasteState.text === trimmed) {
      return aiPasteState.entries;
    }
    return parsedPasteEntries;
  }, [aiEnabled, aiPasteState, pasteText, parsedPasteEntries]);

  // Debounced AI parse for Quick Paste when AI Assist is ON & online
  useEffect(() => {
    if (!isOpen || view !== 'paste' || !aiEnabled || !isOnline) {
      setAiParsingPaste(false);
      return;
    }

    const trimmed = pasteText.trim();
    if (!trimmed) {
      pasteParseSeqRef.current += 1;
      setAiPasteState(null);
      setAiParsingPaste(false);
      setPasteAiFallbackUsed(false);
      return;
    }

    if (aiPasteState?.text === trimmed) {
      return;
    }

    const seq = ++pasteParseSeqRef.current;
    setPasteAiFallbackUsed(false);
    const timer = window.setTimeout(() => {
      setAiParsingPaste(true);
      void smartParseWithAi({
        text: trimmed,
        knownBrands: brands,
        knownShows,
        todayIso,
      })
        .then((entries) => {
          if (pasteParseSeqRef.current !== seq) return;
          if (entries.length > 0) {
            setAiPasteState({ text: trimmed, entries });
          } else {
            setAiPasteState(null);
          }
        })
        .catch(() => {
          if (pasteParseSeqRef.current !== seq) return;
          setAiPasteState(null);
          setPasteAiFallbackUsed(true);
        })
        .finally(() => {
          if (pasteParseSeqRef.current === seq) {
            setAiParsingPaste(false);
          }
        });
    }, 550);

    return () => window.clearTimeout(timer);
  }, [isOpen, view, pasteText, aiEnabled, isOnline, brands, knownShows, todayIso, aiPasteState?.text]);

  // 0. Screenshot-to-Log handler (Multimodal Vision — supports single & multi-date sheets)
  const handleSelectScreenshot = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setScreenshotError(null);
    setScreenshotEntries([]);
    setScreenshotFileName(file.name);

    if (!isOnline) {
      setScreenshotError('Offline — connect to internet or use Video Auto-Read / Quick Paste locally.');
      return;
    }

    setScreenshotBusy(true);
    try {
      const imageDataUri = await compressImageForSubq(file, 1024, 0.78);
      const entries = await screenshotToLog({
        imageDataUri,
        knownBrands: brands,
        knownShows,
        todayIso,
      });

      if (entries.length === 0) {
        setScreenshotError('No episode details detected in that image. Try a clearer crop or Quick Paste.');
        return;
      }

      setScreenshotEntries(entries);
      triggerHaptic(10);
    } catch (err) {
      setScreenshotError(
        err instanceof Error ? err.message : 'Could not analyze screenshot right now.'
      );
    } finally {
      setScreenshotBusy(false);
    }
  };

  // 1. Video Auto-Read handlers
  const handleSelectVideoFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    e.target.value = '';
    setReadingVideos(true);
    try {
      const results = await readMultipleVideoClips(files, brands, knownShows, 1);
      setVideoClips(results);
      triggerHaptic(10);
    } finally {
      setReadingVideos(false);
    }
  };

  const validVideoClips = useMemo(
    () => videoClips.filter((c) => !c.error),
    [videoClips]
  );

  const runVoiceSmartParse = async (rawText: string): Promise<ParsedWorkLogResult | null> => {
    const trimmed = rawText.trim();
    if (!trimmed || !aiEnabledRef.current || !isOnlineRef.current) {
      return null;
    }
    if (aiVoiceState?.text === trimmed) {
      return aiVoiceState.parsed;
    }

    const seq = ++voiceParseSeqRef.current;
    lastVoiceReqTextRef.current = trimmed;
    setAiParsingVoice(true);
    setVoiceAiFallbackUsed(false);

    try {
      const entries = await smartParseWithAi({
        text: trimmed,
        knownBrands: brands,
        knownShows,
        todayIso,
      });
      if (voiceParseSeqRef.current !== seq) return null;
      const first = entries[0];
      if (first && first.hasAnyMatch) {
        setAiVoiceState({ text: trimmed, parsed: first });
        return first;
      }
      setAiVoiceState(null);
      return null;
    } catch {
      if (voiceParseSeqRef.current !== seq) return null;
      setAiVoiceState(null);
      setVoiceAiFallbackUsed(true);
      return null;
    } finally {
      if (voiceParseSeqRef.current === seq) {
        setAiParsingVoice(false);
      }
    }
  };

  // 2. Voice Log handlers
  const startVoiceRecognition = (lang: 'en-IN' | 'hi-IN' | 'en-US' = voiceLang) => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceError('Voice input works best in Chrome / FrameLog Android APK.');
      return;
    }

    stopVoiceRecognition();
    setVoiceError(null);
    setAiVoiceState(null);
    setVoiceAiFallbackUsed(false);
    lastVoiceReqTextRef.current = '';

    try {
      const rec = new Ctor();
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = lang;

      rec.onresult = (event) => {
        let combined = '';
        for (let i = 0; i < event.results.length; i += 1) {
          combined += event.results[i][0]?.transcript ?? '';
        }
        const cleaned = combined.trim();
        latestVoiceTranscriptRef.current = cleaned;
        setVoiceTranscript(cleaned);
      };

      rec.onerror = (event) => {
        const err = event.error || '';
        if (err === 'language-not-supported' && lang === 'hi-IN') {
          startVoiceRecognition('en-IN');
          return;
        }
        if (err === 'language-not-supported' && lang === 'en-IN') {
          startVoiceRecognition('en-US');
          return;
        }
        if (err === 'not-allowed' || err === 'service-not-allowed') {
          setVoiceError('Microphone access was blocked. Allow mic permission or use Quick Paste.');
        } else if (err === 'no-speech') {
          setVoiceError('No speech detected. Hold or tap the mic and try again.');
        } else if (err && err !== 'aborted') {
          setVoiceError('Could not capture voice right now. Try again or use Quick Paste.');
        }
        setVoiceListening(false);
        setVoiceHoldActive(false);
      };

      rec.onend = () => {
        setVoiceListening(false);
        setVoiceHoldActive(false);
        const finalTranscript = latestVoiceTranscriptRef.current.trim();
        if (
          finalTranscript &&
          aiEnabledRef.current &&
          isOnlineRef.current &&
          lastVoiceReqTextRef.current !== finalTranscript
        ) {
          void runVoiceSmartParse(finalTranscript);
        }
      };

      recognitionRef.current = rec;
      rec.start();
      setVoiceListening(true);
      triggerHaptic(10);
    } catch {
      setVoiceError('Voice input could not start on this browser.');
      setVoiceListening(false);
      setVoiceHoldActive(false);
    }
  };

  const handleBatchAutoLog = async (entries: ParsedWorkLogResult[]): Promise<boolean> => {
    if (savingBatch || entries.length === 0 || !onBatchCreateLogs) return false;
    setSavingBatch(true);
    try {
      const res = await onBatchCreateLogs(entries);
      if (res.ok) {
        triggerHaptic([12, 35, 12]);
        onClose();
        return true;
      }
      return false;
    } finally {
      setSavingBatch(false);
    }
  };

  // 3. 1-Tap Clipboard Paste handler (runs directly on user tap gesture)
  const handleQuickPasteCardTap = async () => {
    if (readingClipboard || savingBatch) return;
    setPasteNotice(null);

    if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
      setReadingClipboard(true);
      try {
        const clipText = await Promise.race<string>([
          navigator.clipboard.readText(),
          new Promise<string>((_, reject) =>
            window.setTimeout(() => reject(new Error('Clipboard read timed out')), 1500)
          ),
        ]);
        const trimmed = clipText.trim();
        if (trimmed) {
          let entries: ParsedWorkLogResult[] = [];
          if (aiEnabled && isOnline) {
            try {
              const aiEntries = await smartParseWithAi({
                text: trimmed,
                knownBrands: brands,
                knownShows,
                todayIso,
              });
              if (aiEntries.length > 0) {
                entries = aiEntries;
              }
            } catch {
              // Automatically fall back to local parseMultiDateQuickText
            }
          }

          if (entries.length === 0) {
            entries = parseMultiDateQuickText(trimmed, brands, knownShows, todayIso);
          }

          if (entries.length >= 2 && onBatchCreateLogs) {
            await handleBatchAutoLog(entries);
            return;
          }

          if (entries.length === 1 && entries[0].hasAnyMatch) {
            triggerHaptic(12);
            onApplyParsedText(entries[0], 'clipboard');
            onClose();
            return;
          }
          setPasteText(trimmed);
          setPasteNotice('Could not detect episodes automatically — review or edit below.');
        } else {
          setPasteNotice('Clipboard is empty — paste your WhatsApp update below.');
        }
      } catch {
        setPasteNotice('Clipboard read blocked by browser — paste your text below.');
      } finally {
        setReadingClipboard(false);
      }
    } else {
      setPasteNotice('Paste your WhatsApp update or episode notes below.');
    }

    setView('paste');
  };

  const handleApplyVoiceLog = async () => {
    stopVoiceRecognition();
    const trimmed = voiceTranscript.trim();
    if (!trimmed) return;

    let resultToApply = effectiveVoicePreview;
    if (
      aiEnabled &&
      isOnline &&
      !voiceAiFallbackUsed &&
      (!aiVoiceState || aiVoiceState.text !== trimmed)
    ) {
      const aiRes = await runVoiceSmartParse(trimmed);
      if (aiRes && aiRes.hasAnyMatch) {
        resultToApply = aiRes;
      }
    }

    if (!resultToApply.hasAnyMatch) {
      setVoiceError('Could not detect episode, show, or duration from transcript.');
      return;
    }

    triggerHaptic(12);
    onApplyParsedText(resultToApply, 'voice');
    onClose();
  };

  const handleApplyQuickPaste = async () => {
    if (savingBatch) return;
    const trimmed = pasteText.trim();
    if (!trimmed) return;

    let entriesToApply = effectivePasteEntries;
    if (
      aiEnabled &&
      isOnline &&
      !pasteAiFallbackUsed &&
      (!aiPasteState || aiPasteState.text !== trimmed)
    ) {
      const seq = ++pasteParseSeqRef.current;
      setAiParsingPaste(true);
      try {
        const aiEntries = await smartParseWithAi({
          text: trimmed,
          knownBrands: brands,
          knownShows,
          todayIso,
        });
        if (pasteParseSeqRef.current === seq && aiEntries.length > 0) {
          setAiPasteState({ text: trimmed, entries: aiEntries });
          entriesToApply = aiEntries;
        }
      } catch {
        if (pasteParseSeqRef.current === seq) {
          setPasteAiFallbackUsed(true);
        }
      } finally {
        if (pasteParseSeqRef.current === seq) {
          setAiParsingPaste(false);
        }
      }
    }

    if (entriesToApply.length === 0) {
      setPasteNotice('Could not detect episode details — add show, Ep no., or duration.');
      return;
    }

    if (entriesToApply.length >= 2 && onBatchCreateLogs) {
      await handleBatchAutoLog(entriesToApply);
      return;
    }

    triggerHaptic(12);
    onApplyParsedText(entriesToApply[0], 'paste');
    onClose();
  };

  const renderParsedChips = (parsed: ParsedWorkLogResult) => {
    if (!parsed.hasAnyMatch) return null;
    return (
      <div className="flex flex-wrap gap-1.5">
        {parsed.brand && (
          <span className="px-2.5 py-1 rounded-full bg-[#E5F73B]/20 text-[#5C6600] dark:text-[#E5F73B] text-[11px] font-bold">
            {parsed.brand}
          </span>
        )}
        {parsed.show && (
          <span className="px-2.5 py-1 rounded-full fl-nested text-[11px] font-bold text-zinc-900 dark:text-zinc-100">
            {parsed.show}
          </span>
        )}
        {parsed.episodes.map((ep, i) => (
          <span
            key={`${ep.episodeNo}-${i}`}
            className="px-2.5 py-1 rounded-full bg-[#111114] dark:bg-[#E5F73B] text-[#E5F73B] dark:text-[#09090B] font-mono text-[11px] font-bold tabular-nums"
          >
            {ep.episodeNo || `Ep ${i + 1}`} ·{' '}
            {formatDurationClock(ep.durationMin * 60 + ep.durationSec)}
          </span>
        ))}
        {parsed.creations && (
          <span className="px-2.5 py-1 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
            Creations: {parsed.creations}
          </span>
        )}
        {parsed.corrections && (
          <span className="px-2.5 py-1 rounded-full bg-amber-500/12 text-amber-700 dark:text-amber-300 text-[11px] font-semibold">
            Corrections: {parsed.corrections}
          </span>
        )}
        {parsed.extraCorrections && (
          <span className="px-2.5 py-1 rounded-full bg-rose-500/12 text-rose-700 dark:text-rose-300 text-[11px] font-semibold">
            Extra: {parsed.extraCorrections}
          </span>
        )}
      </div>
    );
  };

  const sheetSubtitle =
    view === 'grid'
      ? 'Zero-clutter shortcuts to fill your episode log in seconds'
      : view === 'video'
      ? 'Read local clip durations · 0 MB uploaded'
      : view === 'voice'
      ? aiEnabled
        ? 'Speak English or Hinglish naturally'
        : 'Speak episode, duration & corrections naturally'
      : view === 'paste'
      ? aiEnabled
        ? 'Parse Hinglish, WhatsApp updates & messy notes'
        : 'Parse WhatsApp updates & episode notes locally'
      : '1-tap repeat shows & clone previous setup';

  const aiHeaderToggle = (
    <button
      type="button"
      role="switch"
      aria-checked={aiEnabled}
      aria-label="Toggle AI Assist"
      data-testid="fast-ai-assist-toggle"
      onClick={() => {
        toggleAiEnabled();
        triggerHaptic(8);
      }}
      className={`h-8 px-2.5 rounded-full fl-nested text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
        aiEnabled
          ? 'border-[#5F6E00]/55 dark:border-[#E5F73B]/45 text-zinc-950 dark:text-white'
          : 'text-zinc-500 dark:text-zinc-400'
      }`}
    >
      <span
        aria-hidden="true"
        className={`w-2 h-2 rounded-full transition-colors shrink-0 ${
          aiEnabled
            ? 'bg-[#5F6E00] dark:bg-[#E5F73B]'
            : 'bg-zinc-400 dark:bg-zinc-600'
        }`}
      />
      <span>AI Assist</span>
    </button>
  );

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Fast Input"
      subtitle={sheetSubtitle}
      headerAction={aiHeaderToggle}
      maxWidthClass="md:max-w-lg"
      testId="fast-input-sheet"
    >
      {/* Hidden Screenshot-to-Log Input */}
      <input
        ref={screenshotInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleSelectScreenshot(e)}
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
      />

      {/* Hidden Multi-File Video Input */}
      <input
        ref={videoFileInputRef}
        type="file"
        accept="video/*"
        multiple
        onChange={(e) => void handleSelectVideoFiles(e)}
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
      />

      {view !== 'grid' && (
        <button
          type="button"
          onClick={() => {
            stopVoiceRecognition();
            setView('grid');
          }}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-[#E5F73B] mb-3.5 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>All Fast Input Tools</span>
        </button>
      )}

      {/* DEFAULT 2x2 TOOL GRID (+ COMPACT SCREENSHOT-TO-LOG WHEN AI ASSIST IS ON) */}
      {view === 'grid' && (
        <div className="space-y-3">
          {aiEnabled && (
            <div
              data-testid="fast-screenshot-card"
              className="rounded-[22px] fl-nested p-3.5 space-y-3"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-2xl bg-[#111114] dark:bg-[#E5F73B]/15 text-[#E5F73B] border border-zinc-800 dark:border-[#E5F73B]/25 flex items-center justify-center shrink-0">
                    {screenshotBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Camera className="w-4 h-4" aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-zinc-950 dark:text-white leading-snug">
                      Screenshot-to-Log
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                      {screenshotBusy
                        ? 'Reading screenshot with AI...'
                        : screenshotFileName || 'Extract episodes & durations from any screenshot'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {(screenshotEntries.length > 0 || screenshotError) && !screenshotBusy && (
                    <button
                      type="button"
                      onClick={() => {
                        setScreenshotEntries([]);
                        setScreenshotError(null);
                        setScreenshotFileName(null);
                      }}
                      aria-label="Clear screenshot result"
                      className="w-8 h-8 rounded-full bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/10 text-zinc-500 hover:text-zinc-950 dark:hover:text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="fast-screenshot-pick-btn"
                    disabled={screenshotBusy || savingBatch}
                    onClick={() => screenshotInputRef.current?.click()}
                    className="h-9 px-3.5 rounded-full bg-[#111114] dark:bg-[#23232A] hover:bg-zinc-800 dark:hover:bg-[#2C2C35] text-white border border-zinc-800 dark:border-white/12 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {screenshotBusy
                      ? 'Scanning...'
                      : screenshotEntries.length > 0
                      ? 'Replace'
                      : 'Upload'}
                  </button>
                </div>
              </div>

              {screenshotError && (
                <p className="text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-2xl px-3 py-2">
                  {screenshotError}
                </p>
              )}

              {screenshotEntries.length === 1 && screenshotEntries[0].hasAnyMatch && (
                <div className="pt-2 border-t border-zinc-200/80 dark:border-white/[0.08] space-y-2.5">
                  {renderParsedChips(screenshotEntries[0])}
                  <button
                    type="button"
                    data-testid="fast-screenshot-fill-btn"
                    onClick={() => {
                      triggerHaptic(12);
                      onApplyParsedText(screenshotEntries[0], 'screenshot');
                      onClose();
                    }}
                    className="w-full h-11 rounded-full bg-[#E5F73B] hover:bg-[#D8EB2B] text-[#09090B] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                    <span>Fill Log Form</span>
                  </button>
                </div>
              )}

              {screenshotEntries.length >= 2 && (
                <div
                  data-testid="fast-screenshot-multi-preview"
                  className="pt-2.5 border-t border-zinc-200/80 dark:border-white/[0.08] space-y-2.5"
                >
                  <div className="max-h-52 overflow-y-auto overscroll-contain space-y-1.5 pr-0.5">
                    {screenshotEntries.map((entry, idx) => (
                      <div
                        key={`${entry.date ?? todayIso}-${entry.show ?? ''}-${idx}`}
                        data-testid={`fast-screenshot-entry-${idx}`}
                        className="rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200/85 dark:border-white/[0.08] px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 text-[11px] leading-snug">
                          <span className="font-mono font-bold text-[#5F6E00] dark:text-[#E5F73B]">
                            {formatShortDateBadge(entry.date || todayIso)}
                          </span>
                          <span className="text-zinc-400 dark:text-zinc-500"> · </span>
                          <span className="font-bold text-zinc-950 dark:text-white">
                            {entry.show || entry.brand || 'Untitled Show'}
                          </span>
                          <span className="text-zinc-400 dark:text-zinc-500"> · </span>
                          <span className="font-mono text-zinc-600 dark:text-zinc-300 tabular-nums">
                            {formatCompactEpisodeList(entry)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setScreenshotEntries((prev) =>
                              prev.filter((_, removeIdx) => removeIdx !== idx)
                            )
                          }
                          aria-label={`Remove ${entry.show || 'entry'} on ${formatShortDateBadge(
                            entry.date || todayIso
                          )}`}
                          className="w-6 h-6 rounded-full text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/10 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                        >
                          <X className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    data-testid="fast-screenshot-autolog-btn"
                    disabled={savingBatch || !onBatchCreateLogs}
                    onClick={() => void handleBatchAutoLog(screenshotEntries)}
                    className="w-full h-11 rounded-full bg-[#E5F73B] hover:bg-[#D8EB2B] text-[#09090B] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {savingBatch ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>Logging Dates...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                        <span>
                          Auto-Log All {countUniqueEntryDates(screenshotEntries, todayIso)} Dates
                        </span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          <div data-testid="fast-input-grid" className="grid grid-cols-2 gap-3">
          {/* 1. Video Auto-Read */}
          <button
            type="button"
            data-testid="fast-tool-video"
            onClick={() => setView('video')}
            className="rounded-[22px] p-4 fl-nested hover:border-zinc-400 dark:hover:border-[#E5F73B]/60 text-left flex flex-col justify-between gap-3 transition-colors cursor-pointer group"
          >
            <span className="w-10 h-10 rounded-2xl bg-[#111114] dark:bg-[#E5F73B]/15 text-[#E5F73B] border border-zinc-800 dark:border-[#E5F73B]/25 flex items-center justify-center">
              <Film className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-extrabold text-zinc-950 dark:text-white group-hover:text-zinc-950 dark:group-hover:text-[#E5F73B] transition-colors">
                Video Auto-Read
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 leading-snug">
                Read exact MP4 / MOV durations locally
              </p>
            </div>
          </button>

          {/* 2. Voice Log */}
          <button
            type="button"
            data-testid="fast-tool-voice"
            onClick={() => setView('voice')}
            className="rounded-[22px] p-4 fl-nested hover:border-zinc-400 dark:hover:border-[#E5F73B]/60 text-left flex flex-col justify-between gap-3 transition-colors cursor-pointer group"
          >
            <span className="w-10 h-10 rounded-2xl bg-[#111114] dark:bg-[#E5F73B]/15 text-[#E5F73B] border border-zinc-800 dark:border-[#E5F73B]/25 flex items-center justify-center">
              <Mic className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-extrabold text-zinc-950 dark:text-white group-hover:text-zinc-950 dark:group-hover:text-[#E5F73B] transition-colors">
                Voice Log
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 leading-snug">
                Hold or tap to speak episode &amp; time
              </p>
            </div>
          </button>

          {/* 3. Quick Paste */}
          <button
            type="button"
            data-testid="fast-tool-paste"
            disabled={readingClipboard}
            onClick={() => void handleQuickPasteCardTap()}
            className="rounded-[22px] p-4 fl-nested hover:border-zinc-400 dark:hover:border-[#E5F73B]/60 text-left flex flex-col justify-between gap-3 transition-colors cursor-pointer group disabled:opacity-60"
          >
            <span className="w-10 h-10 rounded-2xl bg-[#111114] dark:bg-[#E5F73B]/15 text-[#E5F73B] border border-zinc-800 dark:border-[#E5F73B]/25 flex items-center justify-center">
              {readingClipboard ? (
                <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
              ) : (
                <ClipboardPaste className="w-5 h-5" aria-hidden="true" />
              )}
            </span>
            <div>
              <p className="text-sm font-extrabold text-zinc-950 dark:text-white group-hover:text-zinc-950 dark:group-hover:text-[#E5F73B] transition-colors">
                Quick Paste
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 leading-snug">
                {readingClipboard
                  ? aiEnabled && isOnline
                    ? 'Parsing with AI...'
                    : 'Reading clipboard...'
                  : '1-tap clipboard parse for WhatsApp text'}
              </p>
            </div>
          </button>

          {/* 4. Recent Shows */}
          <button
            type="button"
            data-testid="fast-tool-recent"
            onClick={() => setView('recent')}
            className="rounded-[22px] p-4 fl-nested hover:border-zinc-400 dark:hover:border-[#E5F73B]/60 text-left flex flex-col justify-between gap-3 transition-colors cursor-pointer group"
          >
            <span className="w-10 h-10 rounded-2xl bg-[#111114] dark:bg-[#E5F73B]/15 text-[#E5F73B] border border-zinc-800 dark:border-[#E5F73B]/25 flex items-center justify-center">
              <History className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-extrabold text-zinc-950 dark:text-white group-hover:text-zinc-950 dark:group-hover:text-[#E5F73B] transition-colors">
                Recent Shows
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 leading-snug">
                {recentShowChips.length > 0
                  ? `${recentShowChips.length} recent shows & clone`
                  : 'Repeat show shortcuts'}
              </p>
            </div>
          </button>
          </div>
        </div>
      )}

      {/* TOOL 1: VIDEO AUTO-READ */}
      {view === 'video' && (
        <div data-testid="fast-view-video" className="space-y-4">
          <button
            type="button"
            onClick={() => videoFileInputRef.current?.click()}
            disabled={readingVideos}
            className="w-full py-6 px-4 rounded-[22px] border-2 border-dashed border-zinc-300 dark:border-white/20 hover:border-zinc-900 dark:hover:border-[#E5F73B] fl-nested flex flex-col items-center justify-center gap-2 text-center transition-colors cursor-pointer"
          >
            <span className="w-11 h-11 rounded-2xl bg-[#E5F73B] text-[#09090B] flex items-center justify-center">
              {readingVideos ? (
                <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="w-5 h-5" aria-hidden="true" />
              )}
            </span>
            <p className="text-sm font-bold text-zinc-950 dark:text-white">
              {readingVideos ? 'Reading video metadata...' : 'Select Local Video Clips'}
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Supports .mp4, .mov, .webm · Multi-file supported
            </p>
          </button>

          {videoClips.length > 0 && (
            <div className="space-y-2">
              {videoClips.map((clip, idx) => (
                <div
                  key={`${clip.fileName}-${idx}`}
                  className="rounded-[16px] fl-nested px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {clip.fileName}
                    </p>
                    {clip.error ? (
                      <p className="text-[11px] text-red-600 dark:text-red-400 mt-0.5">
                        {clip.error}
                      </p>
                    ) : (
                      <p className="text-[11px] font-mono text-[#5C6600] dark:text-[#E5F73B] font-bold mt-0.5 tabular-nums">
                        → {clip.episodeNo} · {formatDurationClock(clip.durationSeconds)}
                        {clip.matchedShow ? ` · ${clip.matchedShow}` : ''}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <p className="text-center text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            Read locally on device · 0 MB uploaded
          </p>

          {validVideoClips.length > 0 && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(12);
                onApplyVideoClips(validVideoClips);
                onClose();
              }}
              className="w-full h-12 rounded-full bg-[#E5F73B] hover:bg-[#D8EB2B] text-[#09090B] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
              <span>
                Fill {validVideoClips.length}{' '}
                {validVideoClips.length === 1 ? 'Episode' : 'Episodes'}
              </span>
            </button>
          )}
        </div>
      )}

      {/* TOOL 2: HOLD-TO-SPEAK VOICE LOG */}
      {view === 'voice' && (
        <div data-testid="fast-view-voice" className="space-y-4">
          {!speechSupported ? (
            <div className="rounded-[22px] fl-nested p-5 text-center space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-zinc-200/80 dark:bg-white/[0.07] text-zinc-500 dark:text-zinc-300 flex items-center justify-center mx-auto">
                <Mic className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-bold text-zinc-950 dark:text-white">
                Voice input works best in Chrome / FrameLog Android APK
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                This browser does not expose the Web Speech API. You can paste or type a quick summary instead.
              </p>
              <button
                type="button"
                onClick={() => setView('paste')}
                className="h-10 px-5 rounded-full bg-[#E5F73B] hover:bg-[#D8EB2B] text-[#09090B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ClipboardPaste className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Jump to Quick Paste</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-[22px] fl-nested p-5 flex flex-col items-center text-center gap-3.5">
                {/* Language Toggle: EN / Hinglish */}
                <div
                  role="group"
                  aria-label="Voice recognition language"
                  className="inline-flex items-center p-1 rounded-full bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/10 gap-1"
                >
                  {(
                    [
                      { code: 'en-IN', label: 'EN' },
                      { code: 'hi-IN', label: 'Hinglish' },
                    ] as const
                  ).map((opt) => {
                    const active = voiceLang === opt.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        data-testid={`voice-lang-${opt.code}`}
                        aria-pressed={active}
                        onClick={() => {
                          setVoiceLang(opt.code);
                          if (voiceListening) {
                            startVoiceRecognition(opt.code);
                          }
                        }}
                        className={`h-7 px-3 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#E5F73B] text-[#09090B]'
                            : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {/* Hold-to-Speak Primary Volt Mic Button */}
                <button
                  type="button"
                  onPointerDown={() => {
                    setVoiceHoldActive(true);
                    startVoiceRecognition(voiceLang);
                  }}
                  onPointerUp={() => {
                    if (voiceHoldActive) stopVoiceRecognition();
                  }}
                  onPointerCancel={() => {
                    if (voiceHoldActive) stopVoiceRecognition();
                  }}
                  aria-label="Hold to speak episode log"
                  className={`w-18 h-18 rounded-full flex items-center justify-center transition-transform select-none touch-none cursor-pointer ${
                    voiceListening
                      ? 'bg-[#E5F73B] text-[#09090B] scale-105 shadow-[0_0_28px_rgba(229,247,59,0.45)]'
                      : 'bg-[#E5F73B] hover:bg-[#D8EB2B] text-[#09090B] shadow-md'
                  }`}
                >
                  <Mic className="w-7 h-7 stroke-[2.2]" aria-hidden="true" />
                </button>

                {/* Minimal Audio Activity Bars (disabled under Reduce Motion) */}
                {voiceListening && !isReducedMotion && (
                  <div className="flex items-center gap-1 h-4" aria-hidden="true">
                    {[0, 1, 2, 3, 4].map((bar) => (
                      <span
                        key={bar}
                        style={{ animationDelay: `${bar * 90}ms` }}
                        className="w-1 h-3 rounded-full bg-[#6D7A00] dark:bg-[#E5F73B] animate-pulse"
                      />
                    ))}
                  </div>
                )}

                <div className="space-y-1">
                  <p className="text-xs font-extrabold text-zinc-950 dark:text-white">
                    {voiceListening ? 'Listening... speak naturally' : 'Hold mic to speak'}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {voiceLang === 'hi-IN'
                      ? 'Try: "Rahasya Nagar ep 15, do minute bees second, ek correction"'
                      : 'Try: "Episode fifteen, two minutes twenty seconds, one correction"'}
                  </p>
                </div>

                {/* Android Chrome friendly Tap-to-Start / Stop option */}
                <button
                  type="button"
                  onClick={() => {
                    if (voiceListening) {
                      stopVoiceRecognition();
                    } else {
                      setVoiceHoldActive(false);
                      startVoiceRecognition(voiceLang);
                    }
                  }}
                  className="h-9 px-4 rounded-full bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/12 text-xs font-bold text-zinc-800 dark:text-zinc-200 hover:border-zinc-400 dark:hover:border-[#E5F73B]/60 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {voiceListening ? (
                    <>
                      <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                      <span>Tap to Stop</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5 text-[#5F6E00] dark:text-[#E5F73B]" aria-hidden="true" />
                      <span>Or Tap to Start</span>
                    </>
                  )}
                </button>
              </div>

              {voiceError && (
                <p className="text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-2xl px-3.5 py-2.5">
                  {voiceError}
                </p>
              )}

              {voiceTranscript && (
                <div className="rounded-[18px] fl-nested p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] uppercase tracking-wider font-bold text-zinc-500 dark:text-zinc-400">
                      Live Transcript
                    </p>
                    {aiParsingVoice ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#5F6E00] dark:text-[#E5F73B]">
                        <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                        <span>Parsing with AI...</span>
                      </span>
                    ) : voiceAiFallbackUsed ? (
                      <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                        Parsed locally
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs sm:text-sm font-medium text-zinc-950 dark:text-white leading-relaxed">
                    &ldquo;{voiceTranscript}&rdquo;
                  </p>
                  {renderParsedChips(effectiveVoicePreview)}
                </div>
              )}

              <button
                type="button"
                disabled={
                  aiParsingVoice ||
                  !(
                    effectiveVoicePreview.hasAnyMatch ||
                    (aiEnabled && isOnline && voiceTranscript.trim().length > 0 && !voiceAiFallbackUsed)
                  )
                }
                onClick={() => void handleApplyVoiceLog()}
                className="w-full h-12 rounded-full bg-[#E5F73B] hover:bg-[#D8EB2B] text-[#09090B] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-40"
              >
                {aiParsingVoice ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Parsing with AI...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                    <span>Apply to Form</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* TOOL 3: QUICK PASTE FALLBACK VIEW */}
      {view === 'paste' && (
        <div data-testid="fast-view-paste" className="space-y-3.5">
          {pasteNotice && (
            <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300 bg-zinc-100 dark:bg-white/[0.05] border border-zinc-200/80 dark:border-white/[0.08] rounded-2xl px-3.5 py-2.5">
              {pasteNotice}
            </p>
          )}

          <div>
            <label
              htmlFor="fast-paste-textarea"
              className="block text-[11px] uppercase tracking-wider font-bold text-zinc-500 dark:text-zinc-400 mb-1.5"
            >
              Paste WhatsApp Update or Episode Text
            </label>
            <textarea
              id="fast-paste-textarea"
              rows={5}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={'e.g.\nKukuFM — Rahasya Nagar\nEp 14 2:30\nEp 15 01:45\nCorrections: Audio sync'}
              className="w-full p-3.5 rounded-[18px] fl-nested text-[16px] sm:text-xs font-mono leading-relaxed text-zinc-950 dark:text-white placeholder:font-sans placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B] resize-y"
            />
          </div>

          {(aiParsingPaste || effectivePasteEntries.length > 0 || pasteAiFallbackUsed) && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="block text-[10px] uppercase tracking-wider font-bold text-zinc-500 dark:text-zinc-400">
                  {effectivePasteEntries.length >= 2
                    ? `Detected ${effectivePasteEntries.length} Entries · ${countUniqueEntryDates(
                        effectivePasteEntries,
                        todayIso
                      )} Dates`
                    : 'Detected Fields'}
                </span>
                {aiParsingPaste ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#5F6E00] dark:text-[#E5F73B]">
                    <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                    <span>Parsing with AI...</span>
                  </span>
                ) : pasteAiFallbackUsed ? (
                  <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                    Parsed locally
                  </span>
                ) : null}
              </div>

              {effectivePasteEntries.length === 1 && renderParsedChips(effectivePasteEntries[0])}

              {effectivePasteEntries.length >= 2 && (
                <div
                  data-testid="fast-paste-multi-preview"
                  className="max-h-44 overflow-y-auto overscroll-contain space-y-1.5 pr-0.5"
                >
                  {effectivePasteEntries.map((entry, idx) => (
                    <div
                      key={`${entry.date ?? todayIso}-${entry.show ?? ''}-${idx}`}
                      className="rounded-2xl fl-nested px-3 py-2 text-[11px] leading-snug"
                    >
                      <span className="font-mono font-bold text-[#5F6E00] dark:text-[#E5F73B]">
                        {formatShortDateBadge(entry.date || todayIso)}
                      </span>
                      <span className="text-zinc-400 dark:text-zinc-500"> · </span>
                      <span className="font-bold text-zinc-950 dark:text-white">
                        {entry.show || entry.brand || 'Untitled Show'}
                      </span>
                      <span className="text-zinc-400 dark:text-zinc-500"> · </span>
                      <span className="font-mono text-zinc-600 dark:text-zinc-300 tabular-nums">
                        {formatCompactEpisodeList(entry)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            data-testid="fast-paste-apply-btn"
            disabled={
              aiParsingPaste ||
              savingBatch ||
              !(
                effectivePasteEntries.length > 0 ||
                (aiEnabled && isOnline && pasteText.trim().length > 0 && !pasteAiFallbackUsed)
              )
            }
            onClick={() => void handleApplyQuickPaste()}
            className="w-full h-12 rounded-full bg-[#E5F73B] hover:bg-[#D8EB2B] text-[#09090B] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-40"
          >
            {savingBatch ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Auto-Logging Dates...</span>
              </>
            ) : aiParsingPaste ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Parsing with AI...</span>
              </>
            ) : effectivePasteEntries.length >= 2 && onBatchCreateLogs ? (
              <>
                <Zap className="w-4 h-4" aria-hidden="true" />
                <span>
                  Auto-Log All {countUniqueEntryDates(effectivePasteEntries, todayIso)} Dates
                </span>
              </>
            ) : (
              <>
                <Zap className="w-4 h-4" aria-hidden="true" />
                <span>Parse &amp; Apply</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* TOOL 4: RECENT SHOWS (CONSOLIDATED QUICK FILL & CLONE SETUP) */}
      {view === 'recent' && (
        <div data-testid="fast-view-recent" className="space-y-4">
          {cloneSetupSource && (
            <button
              type="button"
              data-testid="clone-setup-button"
              onClick={() => {
                onCloneSetup();
                onClose();
              }}
              className="w-full h-12 px-4 rounded-full bg-[#E5F73B] hover:bg-[#D8EB2B] text-[#09090B] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <CopyPlus className="w-4 h-4" aria-hidden="true" />
              <span>
                {cloneSetupSource.isYesterday
                  ? "Clone Yesterday's Setup"
                  : 'Clone Last Setup'}
                {cloneSetupSource.nextEp ? ` → ${cloneSetupSource.nextEp}` : ''}
              </span>
            </button>
          )}

          {recentShowChips.length > 0 ? (
            <div className="space-y-2">
              <span className="block text-[11px] uppercase tracking-wider font-bold text-zinc-500 dark:text-zinc-400">
                Repeat Shows (1-Tap Fill)
              </span>
              <div className="space-y-2">
                {recentShowChips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => {
                      onSelectQuickFillChip(chip);
                      onClose();
                    }}
                    className="w-full px-4 py-3 rounded-[18px] fl-nested hover:border-zinc-400 dark:hover:border-[#E5F73B]/60 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-zinc-950 dark:text-white truncate">
                        {chip.show}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                        {chip.brand}
                      </p>
                    </div>
                    {chip.nextEp && (
                      <span className="px-2.5 py-1 rounded-full bg-[#111114] dark:bg-[#E5F73B]/15 text-[#E5F73B] font-mono text-[11px] font-bold tabular-nums shrink-0">
                        → {chip.nextEp}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-[20px] fl-nested p-5 text-center">
              <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                Log your first episode to unlock 1-tap recent show shortcuts.
              </p>
            </div>
          )}
        </div>
      )}
    </BottomSheet>
  );
};
