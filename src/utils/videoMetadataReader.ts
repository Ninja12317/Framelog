import { clampMinutes, clampSeconds } from './metrics';

export interface ParsedVideoClipResult {
  fileName: string;
  episodeNo: string;
  durationSeconds: number;
  durationMin: number;
  durationSec: number;
  matchedBrand?: string;
  matchedShow?: string;
  error?: string;
}

/**
 * Splits total seconds into clamped { durationMin, durationSec }.
 */
export function splitDurationSeconds(totalSeconds: number): {
  durationMin: number;
  durationSec: number;
} {
  const safe = Number.isFinite(totalSeconds) ? Math.max(0, Math.round(totalSeconds)) : 0;
  const mins = clampMinutes(Math.floor(safe / 60));
  const secs = clampSeconds(safe % 60);
  return { durationMin: mins, durationSec: secs };
}

/**
 * Extracts a clean episode label from a local video filename.
 * Examples:
 * - "RoyalRevenge_Ep14.mp4" -> "Ep 14"
 * - "Episode_09_final.mov" -> "Ep 09"
 * - "S01E12_cut.mp4" -> "Ep 12"
 * - "EP-7.webm" -> "Ep 7"
 * - "Ep#04_master.mp4" -> "Ep 04"
 * - "clip_final_cut.mp4" -> "" (caller falls back to auto-incremented episode labels)
 */
export function extractEpisodeFromFilename(filename: string): string {
  const base = filename.replace(/\.[^/.]+$/, '').trim();
  if (!base) return '';

  // 1. S01E14 / S1_E09 pattern
  const seasonEpMatch = /(?:^|[\s._\-\[(])S\d{1,2}[\s._-]*E(\d{1,4})(?=$|[\s._\-\])v])/i.exec(base);
  if (seasonEpMatch) {
    return `Ep ${seasonEpMatch[1]}`;
  }

  // 2. Explicit Ep / Episode / E marker followed by digits
  const explicitMatch = /(?:^|[\s._\-\[(])(?:episodes?|eps?|ep)[\s._\-#]*(\d{1,4})(?=$|[\s._\-\])v])/i.exec(
    base
  );
  if (explicitMatch) {
    return `Ep ${explicitMatch[1]}`;
  }

  // 3. Compact suffix like "RoyalRevengeEp14" or "ShowEP09"
  const compactMatch = /(?:episode|ep)[\s._\-#]*(\d{1,4})(?!\d)/i.exec(base);
  if (compactMatch) {
    return `Ep ${compactMatch[1]}`;
  }

  // 4. Leading standalone number like "14_final.mp4" or "09-roughcut.mov" (avoid 4-digit years like 2026)
  const leadingNum = /^(\d{1,3})(?:[\s._-]|$)/.exec(base);
  if (leadingNum) {
    return `Ep ${leadingNum[1]}`;
  }

  return '';
}

function normalizeToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

/**
 * Optionally matches a known Brand and/or Show name inside a video filename.
 * Strips separators (_, -, spaces) so "RoyalRevenge_Ep14.mp4" matches "Royal Revenge".
 */
export function matchBrandAndShowFromFilename(
  filename: string,
  knownBrands: string[],
  knownShows: Array<{ brand: string; show: string }>
): { brand?: string; show?: string } {
  const base = filename.replace(/\.[^/.]+$/, '');
  const normalizedBase = normalizeToken(base);
  if (!normalizedBase) return {};

  let matchedBrand: string | undefined;
  let matchedShow: string | undefined;

  // Match longest show name first for accuracy
  const sortedShows = [...knownShows]
    .filter((item) => item.show.trim().length >= 3)
    .sort((a, b) => b.show.length - a.show.length);

  for (const item of sortedShows) {
    const normShow = normalizeToken(item.show);
    if (normShow.length >= 3 && normalizedBase.includes(normShow)) {
      matchedShow = item.show.trim();
      matchedBrand = item.brand.trim();
      break;
    }
  }

  if (!matchedBrand) {
    const sortedBrands = [...knownBrands]
      .filter((b) => b.trim().length >= 3)
      .sort((a, b) => b.length - a.length);

    for (const b of sortedBrands) {
      const normBrand = normalizeToken(b);
      if (normBrand.length >= 3 && normalizedBase.includes(normBrand)) {
        matchedBrand = b.trim();
        break;
      }
    }
  }

  return { brand: matchedBrand, show: matchedShow };
}

/**
 * Reads exact video duration 100% locally on device using an off-screen HTML5 <video preload="metadata"> element.
 * Immediately calls URL.revokeObjectURL on loadedmetadata, onerror, or timeout — 0 MB uploaded.
 */
export function readLocalVideoDuration(file: File, timeoutMs = 12_000): Promise<number> {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined' || typeof URL === 'undefined') {
      reject(new Error('Browser video metadata API unavailable.'));
      return;
    }

    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    const objectUrl = URL.createObjectURL(file);
    let settled = false;

    const cleanup = () => {
      video.removeAttribute('src');
      try {
        video.load();
      } catch {
        // Ignore cleanup load errors
      }
      URL.revokeObjectURL(objectUrl);
    };

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Timed out reading video metadata.'));
    }, timeoutMs);

    video.onloadedmetadata = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      const dur = video.duration;
      cleanup();
      if (Number.isFinite(dur) && dur >= 0) {
        resolve(Math.round(dur));
      } else {
        reject(new Error('Could not determine video duration.'));
      }
    };

    video.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      cleanup();
      reject(new Error('Unsupported video codec or unreadable file.'));
    };

    video.src = objectUrl;
  });
}

/**
 * Reads metadata for multiple local video clips and extracts episode labels + optional brand/show hints.
 */
export async function readMultipleVideoClips(
  files: File[],
  knownBrands: string[],
  knownShows: Array<{ brand: string; show: string }>,
  fallbackStartEpisodeNum = 1
): Promise<ParsedVideoClipResult[]> {
  let fallbackCounter = Math.max(1, fallbackStartEpisodeNum);
  const results: ParsedVideoClipResult[] = [];

  for (const file of files) {
    const extractedEp = extractEpisodeFromFilename(file.name);
    const episodeNo = extractedEp || `Ep ${fallbackCounter}`;
    if (!extractedEp) {
      fallbackCounter += 1;
    } else {
      const digits = /\d+/.exec(extractedEp);
      if (digits) {
        fallbackCounter = Math.max(fallbackCounter, Number.parseInt(digits[0], 10) + 1);
      }
    }

    const hints = matchBrandAndShowFromFilename(file.name, knownBrands, knownShows);

    try {
      const durationSeconds = await readLocalVideoDuration(file);
      const { durationMin, durationSec } = splitDurationSeconds(durationSeconds);
      results.push({
        fileName: file.name,
        episodeNo,
        durationSeconds,
        durationMin,
        durationSec,
        matchedBrand: hints.brand,
        matchedShow: hints.show,
      });
    } catch (err) {
      results.push({
        fileName: file.name,
        episodeNo,
        durationSeconds: 0,
        durationMin: 0,
        durationSec: 0,
        matchedBrand: hints.brand,
        matchedShow: hints.show,
        error: err instanceof Error ? err.message : 'Could not read clip duration.',
      });
    }
  }

  return results;
}
