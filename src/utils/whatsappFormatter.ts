import type { WorkLog } from '../types/workLog';
import {
  formatDurationClock,
  formatFullDuration,
  formatReadableDate,
} from './metrics';

const DIVIDER = '━━━━━━━━━━━━━━';

function formatEntryLines(log: WorkLog): string[] {
  const lines: string[] = [];
  lines.push(`*${log.brand.trim()}* — ${log.show.trim()}`);

  for (const ep of log.episodes) {
    const label = ep.episodeNo.trim() || 'Episode';
    lines.push(`• ${label} — ${formatDurationClock(ep.durationSeconds)}`);
  }

  const creations = log.creations.trim();
  const corrections = log.corrections.trim();
  const extraCorrections = log.extraCorrections.trim();
  const description = log.description.trim();

  if (creations) {
    lines.push(`*Creations:* ${creations}`);
  }
  if (corrections) {
    lines.push(`*Corrections:* ${corrections}`);
  }
  if (extraCorrections) {
    lines.push(`*Extra Corrections:* ${extraCorrections}`);
  }
  if (description) {
    lines.push(`*Description:* ${description}`);
  }

  return lines;
}

/**
 * Formats a single day's logs into a clean WhatsApp-ready daily update message.
 */
export function formatDailyWhatsAppUpdate(dateIso: string, logs: WorkLog[]): string {
  const ordered = [...logs].sort((a, b) => a.createdAt - b.createdAt);
  const totalEpisodes = ordered.reduce((sum, l) => sum + l.episodes.length, 0);
  const totalSeconds = ordered.reduce((sum, l) => sum + Math.max(0, l.totalDurationSeconds), 0);

  const sections: string[] = [
    `*Daily Work Update — ${formatReadableDate(dateIso)}*`,
    DIVIDER,
  ];

  if (ordered.length > 0) {
    const entryBlocks = ordered.map((log) => formatEntryLines(log).join('\n'));
    sections.push(entryBlocks.join('\n\n'));
  }

  sections.push(
    DIVIDER,
    `*Total Episodes:* ${totalEpisodes}`,
    `*Total Duration:* ${formatFullDuration(totalSeconds)}`
  );

  return sections.join('\n');
}

/**
 * Formats a single WorkLog entry into a clean WhatsApp-ready update snippet.
 */
export function formatSingleLogWhatsAppUpdate(log: WorkLog): string {
  return formatDailyWhatsAppUpdate(log.date, [log]);
}

/**
 * Builds a standard wa.me deep-link with encoded message payload.
 */
export function buildWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/**
 * Copies plain text to the clipboard with a reliable fallback for mobile WebViews.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }

  if (typeof document === 'undefined') return false;

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

/**
 * Triggers native Web Share API when available on mobile touch devices.
 * Returns true if the native share sheet handled the action (or was cancelled by user).
 */
export async function tryNativeShareUpdate(text: string): Promise<boolean> {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return false;
  }

  const isCoarsePointer =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;

  if (!isCoarsePointer) {
    return false;
  }

  try {
    await navigator.share({
      title: 'FrameLog Daily Work Update',
      text,
    });
    return true;
  } catch (err) {
    // If the user dismissed the share sheet, treat as handled so we don't also open a link
    if (err instanceof Error && err.name === 'AbortError') {
      return true;
    }
    return false;
  }
}
