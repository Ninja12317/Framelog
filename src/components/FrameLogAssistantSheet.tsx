import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ImagePlus,
  Loader2,
  RotateCcw,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import type { AssistantContextSnapshot } from '../utils/assistantContext';
import {
  compressImageForSubq,
  sendAssistantChat,
  type AssistantChatMessage,
} from '../utils/subqClient';
import { formatDurationClock, parseLocalIsoDate } from '../utils/metrics';
import type { ParsedWorkLogResult } from '../utils/quickTextParser';
import { copyTextToClipboard } from '../utils/whatsappFormatter';
import { useMotionPreference } from '../hooks/useMotionPreference';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { BatchLogSaveResult } from './LogWorkView';
import { BottomSheet } from './BottomSheet';
import { AssistantGeometricIcon } from './FrameLogAssistantFAB';

interface FrameLogAssistantSheetProps {
  isOpen: boolean;
  onClose: () => void;
  contextSnapshot: AssistantContextSnapshot;
  brands: string[];
  todayIso: string;
  onBatchCreateLogs?: (entries: ParsedWorkLogResult[]) => Promise<BatchLogSaveResult>;
  onNotify: (message: string) => void;
}

function formatAssistantDateTag(iso?: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return 'Today';
  const d = parseLocalIsoDate(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatAssistantEpisodesLine(entry: ParsedWorkLogResult): string {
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

function countDistinctEntryDates(entries: ParsedWorkLogResult[], fallbackDate: string): number {
  const unique = new Set(entries.map((e) => e.date || fallbackDate));
  return Math.max(1, unique.size);
}

const STARTER_CHIPS: readonly string[] = [
  'Summarize my week',
  'Which brand has most rework?',
  'My earnings & next badge',
  'How do I use Fast Input?',
] as const;

function makeMessageId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Safely renders inline **bold** segments without using dangerouslySetInnerHTML.
 */
function renderInlineBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-zinc-950 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

/**
 * Safely renders line breaks, bullet items, and **bold** spans cleanly in JSX.
 */
function renderFormattedReply(reply: string): React.ReactNode {
  const lines = reply.split(/\r?\n/);

  return (
    <div className="space-y-1.5 text-xs sm:text-[13px] leading-relaxed text-zinc-800 dark:text-zinc-200 break-words">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={idx} className="h-1" aria-hidden="true" />;
        }

        const bulletMatch = /^(?:[-*•]\s+)(.+)$/.exec(line);
        if (bulletMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-0.5">
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full bg-[#5F6E00] dark:bg-[#E5F73B] mt-1.5 shrink-0"
              />
              <span className="min-w-0 flex-1">{renderInlineBold(bulletMatch[1])}</span>
            </div>
          );
        }

        const numberedMatch = /^(\d+[.)])\s+(.+)$/.exec(line);
        if (numberedMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-0.5">
              <span className="font-mono text-[11px] font-bold text-[#5F6E00] dark:text-[#E5F73B] mt-0.5 shrink-0 tabular-nums">
                {numberedMatch[1]}
              </span>
              <span className="min-w-0 flex-1">{renderInlineBold(numberedMatch[2])}</span>
            </div>
          );
        }

        return <p key={idx}>{renderInlineBold(line)}</p>;
      })}
    </div>
  );
}

export const FrameLogAssistantSheet: React.FC<FrameLogAssistantSheetProps> = ({
  isOpen,
  onClose,
  contextSnapshot,
  brands,
  todayIso,
  onBatchCreateLogs,
  onNotify,
}) => {
  const { isReducedMotion, triggerHaptic } = useMotionPreference();
  const isOnline = useOnlineStatus();

  const [messages, setMessages] = useState<AssistantChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [pendingImage, setPendingImage] = useState<{
    dataUri: string;
    name: string;
  } | null>(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [loggingMsgId, setLoggingMsgId] = useState<string | null>(null);
  const [loggedMsgCounts, setLoggedMsgCounts] = useState<Record<string, number>>({});

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const threadRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const requestSeqRef = useRef(0);
  const loggingLockRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const el = threadRef.current;
    if (!el || !isOpen) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: isReducedMotion ? 'auto' : 'smooth',
    });
  }, [messages, sending, isOpen, isReducedMotion]);

  const handleAttachImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImageBusy(true);
    try {
      const dataUri = await compressImageForSubq(file, 1024, 0.78);
      setPendingImage({ dataUri, name: file.name });
      triggerHaptic(8);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Could not process attached image.'
      );
    } finally {
      setImageBusy(false);
    }
  };

  const dispatchHistoryToApi = async (historyForSend: AssistantChatMessage[]) => {
    if (!isOnline) {
      setMessages([
        ...historyForSend,
        {
          id: makeMessageId('err'),
          role: 'assistant',
          text: 'You are currently offline. Connect to the internet and tap Retry.',
          createdAt: Date.now(),
          isError: true,
        },
      ]);
      return;
    }

    const seq = ++requestSeqRef.current;
    setSending(true);
    try {
      const response = await sendAssistantChat({
        contextSnapshot,
        messages: historyForSend,
        knownBrands: brands,
        todayIso,
      });
      if (requestSeqRef.current !== seq) return;
      setMessages((prev) => [
        ...prev,
        {
          id: makeMessageId('asst'),
          role: 'assistant',
          text: response.reply,
          ...(response.parsedEntries && response.parsedEntries.length > 0
            ? { parsedEntries: response.parsedEntries }
            : {}),
          createdAt: Date.now(),
        },
      ]);
      triggerHaptic(8);
    } catch (err) {
      if (requestSeqRef.current !== seq) return;
      const errText =
        err instanceof Error
          ? err.message
          : 'Could not reach FrameLog Assistant right now.';
      setMessages((prev) => [
        ...prev,
        {
          id: makeMessageId('err'),
          role: 'assistant',
          text: errText,
          createdAt: Date.now(),
          isError: true,
        },
      ]);
    } finally {
      if (requestSeqRef.current === seq) {
        setSending(false);
      }
    }
  };

  const handleSend = async (overrideText?: string) => {
    if (sending || imageBusy) return;
    const text = (overrideText ?? inputText).trim();
    const attached = overrideText ? null : pendingImage;

    if (!text && !attached) return;

    const userMessage: AssistantChatMessage = {
      id: makeMessageId('usr'),
      role: 'user',
      text: text || 'Analyze this image and help me with it.',
      ...(attached ? { imageDataUri: attached.dataUri } : {}),
      createdAt: Date.now(),
    };

    const nextHistory = [
      ...messages.filter((m) => !m.isError),
      userMessage,
    ];
    setMessages(nextHistory);
    if (!overrideText) {
      setInputText('');
      setPendingImage(null);
    }
    triggerHaptic(10);

    await dispatchHistoryToApi(nextHistory);
  };

  const handleRetryLast = async () => {
    if (sending) return;
    const cleaned = messages.filter((m) => !m.isError);
    if (cleaned.length === 0) return;
    setMessages(cleaned);
    await dispatchHistoryToApi(cleaned);
  };

  const handleCopyReply = async (msg: AssistantChatMessage) => {
    const ok = await copyTextToClipboard(msg.text);
    if (ok) {
      triggerHaptic(8);
      setCopiedId(msg.id);
      onNotify('Assistant reply copied ✓');
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedId((curr) => (curr === msg.id ? null : curr));
        copyTimerRef.current = null;
      }, 1600);
    } else {
      onNotify('Could not copy reply right now.');
    }
  };

  const handleLogAssistantEntries = async (msg: AssistantChatMessage) => {
    const entries = msg.parsedEntries;
    if (!entries || entries.length === 0 || !onBatchCreateLogs) return;
    if (loggedMsgCounts[msg.id] !== undefined || loggingLockRef.current.has(msg.id)) {
      return;
    }

    loggingLockRef.current.add(msg.id);
    setLoggingMsgId(msg.id);
    try {
      const result = await onBatchCreateLogs(entries);
      if (result.ok) {
        triggerHaptic([12, 35, 12]);
        setLoggedMsgCounts((prev) => ({ ...prev, [msg.id]: result.dateCount }));
      }
    } finally {
      loggingLockRef.current.delete(msg.id);
      setLoggingMsgId((curr) => (curr === msg.id ? null : curr));
    }
  };

  const handleClearThread = () => {
    requestSeqRef.current += 1;
    loggingLockRef.current.clear();
    setSending(false);
    setLoggingMsgId(null);
    setLoggedMsgCounts({});
    setMessages([]);
    setPendingImage(null);
    setInputText('');
    triggerHaptic(8);
  };

  const logCount = contextSnapshot?.analytics?.totalLogsCount ?? 0;
  const headerControls = (
    <div className="flex items-center gap-1.5">
      <span
        data-testid="assistant-synced-pill"
        className="h-8 px-2.5 rounded-full fl-nested font-mono text-[10px] font-bold text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums"
      >
        <span
          aria-hidden="true"
          className="w-1.5 h-1.5 rounded-full bg-[#5F6E00] dark:bg-[#E5F73B] shrink-0"
        />
        <span>
          Synced · {logCount} {logCount === 1 ? 'log' : 'logs'}
        </span>
      </span>

      {messages.length > 0 && (
        <button
          type="button"
          onClick={handleClearThread}
          aria-label="Clear assistant chat"
          title="Clear chat"
          data-testid="assistant-clear-btn"
          className="w-8 h-8 rounded-full fl-nested flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:hover:text-[#E5F73B] transition-colors cursor-pointer shrink-0"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="FrameLog Assistant"
      subtitle="Studio intelligence · Grounded in your live logs"
      headerAction={headerControls}
      maxWidthClass="md:max-w-lg"
      testId="framelog-assistant-sheet"
    >
      {/* Hidden Image Picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleAttachImage(e)}
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
      />

      <div
        data-no-swipe="true"
        onTouchStart={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        className="flex flex-col gap-3.5"
      >
        {/* Message Thread or Starter Empty State */}
        <div
          ref={threadRef}
          data-testid="assistant-thread"
          className="min-h-[250px] max-h-[48dvh] overflow-y-auto overscroll-contain space-y-3 pr-0.5"
        >
          {messages.length === 0 ? (
            <div
              data-testid="assistant-empty-state"
              className="rounded-[22px] fl-nested p-4 space-y-3.5"
            >
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-2xl bg-[#18181B] dark:bg-[#14161A] text-white border border-[#5F6E00] dark:border-[#E5F73B]/60 flex items-center justify-center shrink-0">
                  <AssistantGeometricIcon className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-zinc-950 dark:text-white">
                    Ready when you are, {contextSnapshot?.profile?.displayName || 'Creator'}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                    Ask in English or Hinglish about your episodes, rework, earnings, badges, or attach a screenshot.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {STARTER_CHIPS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    data-testid="assistant-starter-chip"
                    onClick={() => void handleSend(prompt)}
                    className="px-3.5 py-2.5 rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/10 hover:border-[#5F6E00] dark:hover:border-[#E5F73B]/65 text-left text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:text-zinc-950 dark:hover:text-[#E5F73B] transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              if (msg.role === 'user') {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-[20px] rounded-br-md bg-[#18181B] dark:bg-[#22242A] text-white border border-zinc-800 dark:border-[#E5F73B]/35 px-3.5 py-2.5 space-y-2">
                      {msg.imageDataUri && (
                        <img
                          src={msg.imageDataUri}
                          alt="Attached screenshot"
                          className="max-h-36 w-auto rounded-xl border border-white/15 object-contain"
                        />
                      )}
                      <p className="text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap break-words">
                        {msg.text}
                      </p>
                    </div>
                  </div>
                );
              }

              if (msg.isError) {
                return (
                  <div key={msg.id} className="flex justify-start">
                    <div className="max-w-[90%] rounded-[20px] rounded-bl-md border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 space-y-2">
                      <p className="text-xs font-medium text-amber-800 dark:text-amber-300 leading-relaxed">
                        {msg.text}
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleRetryLast()}
                        className="h-7 px-3 rounded-full bg-[#18181B] dark:bg-[#E5F73B] text-white dark:text-[#09090B] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        <span>Retry</span>
                      </button>
                    </div>
                  </div>
                );
              }

              const isCopied = copiedId === msg.id;
              const parsedEntries = msg.parsedEntries ?? [];
              const hasParsedEntries = parsedEntries.length > 0;
              const distinctDatesCount = hasParsedEntries
                ? countDistinctEntryDates(parsedEntries, todayIso)
                : 0;
              const loggedDates = loggedMsgCounts[msg.id];
              const isLoggingThis = loggingMsgId === msg.id;

              return (
                <div key={msg.id} className="flex flex-col items-start gap-2">
                  <div className="max-w-[92%] rounded-[20px] rounded-bl-md fl-nested px-3.5 py-3 space-y-2">
                    {renderFormattedReply(msg.text)}
                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => void handleCopyReply(msg)}
                        aria-label="Copy assistant reply"
                        className="h-7 px-2.5 rounded-full bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/10 hover:border-zinc-400 dark:hover:border-[#E5F73B]/60 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3 h-3 text-[#5F6E00] dark:text-[#E5F73B]" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" aria-hidden="true" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {hasParsedEntries && onBatchCreateLogs && (
                    <div
                      data-testid="assistant-parsed-entries-card"
                      className="w-full max-w-[92%] rounded-[20px] fl-nested p-3 space-y-2.5 border border-[#5F6E00]/30 dark:border-[#E5F73B]/30"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] uppercase tracking-wider font-bold text-[#5F6E00] dark:text-[#E5F73B]">
                          Detected {parsedEntries.length}{' '}
                          {parsedEntries.length === 1 ? 'Entry' : 'Entries'} · {distinctDatesCount}{' '}
                          {distinctDatesCount === 1 ? 'Date' : 'Dates'}
                        </span>
                      </div>

                      <div className="max-h-40 overflow-y-auto overscroll-contain space-y-1 pr-0.5">
                        {parsedEntries.map((entry, idx) => (
                          <div
                            key={`${msg.id}-entry-${idx}`}
                            className="rounded-xl bg-white dark:bg-[#141418] border border-zinc-200/80 dark:border-white/[0.08] px-2.5 py-1.5 text-[11px] leading-snug"
                          >
                            <span className="font-mono font-bold text-[#5F6E00] dark:text-[#E5F73B]">
                              {formatAssistantDateTag(entry.date || todayIso)}
                            </span>
                            <span className="text-zinc-400 dark:text-zinc-500"> · </span>
                            <span className="font-bold text-zinc-950 dark:text-white">
                              {entry.show || entry.brand || 'Untitled Show'}
                            </span>
                            <span className="text-zinc-400 dark:text-zinc-500"> · </span>
                            <span className="font-mono text-zinc-600 dark:text-zinc-300 tabular-nums">
                              {formatAssistantEpisodesLine(entry)}
                            </span>
                          </div>
                        ))}
                      </div>

                      <button
                        type="button"
                        data-testid="assistant-log-all-btn"
                        disabled={isLoggingThis || loggedDates !== undefined}
                        onClick={() => void handleLogAssistantEntries(msg)}
                        className={`w-full h-10 rounded-full font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors ${
                          loggedDates !== undefined
                            ? 'bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 cursor-default'
                            : 'bg-[#E5F73B] hover:bg-[#D8EB2B] text-[#09090B] cursor-pointer disabled:opacity-50'
                        }`}
                      >
                        {isLoggingThis ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            <span>Logging...</span>
                          </>
                        ) : loggedDates !== undefined ? (
                          <>
                            <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                            <span>
                              Logged {loggedDates} {loggedDates === 1 ? 'Date' : 'Dates'}
                            </span>
                          </>
                        ) : (
                          <>
                            <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                            <span>
                              {distinctDatesCount === 1
                                ? 'Log 1 Date Directly'
                                : `Log All ${distinctDatesCount} Dates Directly`}
                            </span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}

          {sending && (
            <div data-testid="assistant-thinking" className="flex justify-start">
              <div className="rounded-[20px] rounded-bl-md fl-nested px-3.5 py-2.5 inline-flex items-center gap-2 text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                {isReducedMotion ? (
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-full bg-[#5F6E00] dark:bg-[#E5F73B]"
                  />
                ) : (
                  <Loader2
                    className="w-3.5 h-3.5 animate-spin text-[#5F6E00] dark:text-[#E5F73B]"
                    aria-hidden="true"
                  />
                )}
                <span>Thinking...</span>
              </div>
            </div>
          )}
        </div>

        {/* Removable Image Preview Strip */}
        {pendingImage && (
          <div
            data-testid="assistant-pending-image"
            className="rounded-2xl fl-nested p-2 flex items-center justify-between gap-2.5"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={pendingImage.dataUri}
                alt="Pending upload preview"
                className="w-11 h-11 rounded-xl object-cover border border-zinc-300 dark:border-white/15 shrink-0"
              />
              <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300 truncate">
                {pendingImage.name}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPendingImage(null)}
              aria-label="Remove attached image"
              className="w-7 h-7 rounded-full bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/10 text-zinc-500 hover:text-zinc-950 dark:hover:text-white flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Bottom Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend();
          }}
          className="pt-2 border-t border-zinc-200/80 dark:border-white/[0.08] flex items-center gap-2"
        >
          <button
            type="button"
            disabled={sending || imageBusy}
            onClick={() => fileInputRef.current?.click()}
            aria-label="Attach image"
            title="Attach screenshot or image"
            data-testid="assistant-attach-btn"
            className="w-10 h-10 rounded-full fl-nested hover:border-zinc-400 dark:hover:border-[#E5F73B]/60 text-zinc-700 dark:text-zinc-200 flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-50"
          >
            {imageBusy ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <ImagePlus className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Ask about your logs, episodes, earnings, or attach a screenshot..."
            aria-label="Ask FrameLog Assistant"
            data-testid="assistant-input"
            disabled={sending}
            className="flex-1 min-w-0 h-11 px-3.5 rounded-full fl-nested text-[16px] sm:text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
          />

          <button
            type="submit"
            disabled={sending || imageBusy || (!inputText.trim() && !pendingImage)}
            aria-label="Send message"
            data-testid="assistant-send-btn"
            className="w-10 h-10 rounded-full bg-[#E5F73B] hover:bg-[#D8EB2B] text-[#09090B] flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-40"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      </div>
    </BottomSheet>
  );
};
