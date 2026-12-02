import { clampMinutes, clampSeconds, padTwo, shiftIsoDays } from './metrics';

export interface ParsedEpisodeInput {
  episodeNo: string;
  durationMin: number;
  durationSec: number;
}

export interface ParsedWorkLogResult {
  date?: string;
  dateExplicit: boolean;
  brand?: string;
  show?: string;
  episodes: ParsedEpisodeInput[];
  creations?: string;
  corrections?: string;
  extraCorrections?: string;
  description?: string;
  hasAnyMatch: boolean;
}

export interface QuickParseOptions {
  knownBrands: string[];
  knownShows: Array<{ brand: string; show: string }>;
  todayIso: string;
}

const MONTH_NAME_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const ONES_WORDS: Record<string, number> = {
  zero: 0,
  oh: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
};

const TENS_WORDS: Record<string, number> = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

/**
 * Adjusts a MIN:SEC pair by a signed delta in seconds (e.g. -10 or +10),
 * safely clamping at 00:00 and carrying seconds >= 60 into minutes.
 */
export function adjustDurationByDelta(
  currentMin: number,
  currentSec: number,
  deltaSeconds: number
): { durationMin: number; durationSec: number } {
  const safeMin = clampMinutes(currentMin);
  const safeSec = clampSeconds(currentSec);
  const nextTotal = Math.max(0, Math.min(999 * 60 + 59, safeMin * 60 + safeSec + deltaSeconds));
  return {
    durationMin: clampMinutes(Math.floor(nextTotal / 60)),
    durationSec: clampSeconds(nextTotal % 60),
  };
}

/**
 * Converts spoken English number words (0-199) into digits so voice transcripts like
 * "episode fifteen, two minutes twenty seconds, one correction" parse identically to typed text.
 */
export function normalizeSpokenNumbers(raw: string): string {
  let text = raw
    .replace(/\ba\s+minute\b/gi, '1 minute')
    .replace(/\bhalf\s+a\s+minute\b/gi, '30 seconds')
    .replace(/\band\s+a\s+half\s+minutes?\b/gi, ' minutes 30 seconds');

  // Compound hundreds: e.g. "one hundred twenty five" or "one hundred twenty"
  const onesPattern = Object.keys(ONES_WORDS).join('|');
  const tensPattern = Object.keys(TENS_WORDS).join('|');

  const hundredRegex = new RegExp(
    `\\b(${onesPattern})\\s+hundred(?:\\s+(?:and\\s+)?(${tensPattern})(?:[\\s-]+(${onesPattern}))?|\\s+(?:and\\s+)?(${onesPattern}))?\\b`,
    'gi'
  );
  text = text.replace(hundredRegex, (_m, h, t, o1, o2) => {
    const hv = ONES_WORDS[String(h).toLowerCase()] ?? 0;
    const tv = t ? TENS_WORDS[String(t).toLowerCase()] ?? 0 : 0;
    const ov = o1
      ? ONES_WORDS[String(o1).toLowerCase()] ?? 0
      : o2
      ? ONES_WORDS[String(o2).toLowerCase()] ?? 0
      : 0;
    return String(hv * 100 + tv + ov);
  });

  // Compound tens + ones: "twenty five", "forty-two"
  const compoundRegex = new RegExp(`\\b(${tensPattern})[\\s-]+(${onesPattern})\\b`, 'gi');
  text = text.replace(compoundRegex, (_m, t, o) => {
    const tv = TENS_WORDS[String(t).toLowerCase()] ?? 0;
    const ov = ONES_WORDS[String(o).toLowerCase()] ?? 0;
    return String(tv + ov);
  });

  // Standalone tens: "twenty", "thirty"
  const tensRegex = new RegExp(`\\b(${tensPattern})\\b`, 'gi');
  text = text.replace(tensRegex, (m) => String(TENS_WORDS[m.toLowerCase()] ?? m));

  // Standalone ones/teens (skip "oh" unless adjacent to digit/time context)
  const safeOnes = Object.keys(ONES_WORDS).filter((w) => w !== 'oh');
  const onesRegex = new RegExp(`\\b(${safeOnes.join('|')})\\b`, 'gi');
  text = text.replace(onesRegex, (m) => String(ONES_WORDS[m.toLowerCase()] ?? m));

  return text;
}

function parseDateFromText(text: string, todayIso: string): { date?: string; explicit: boolean } {
  const lower = text.toLowerCase();

  // 1. Explicit ISO date YYYY-MM-DD
  const isoMatch = /\b(20\d{2})-(\d{2})-(\d{2})\b/.exec(text);
  if (isoMatch) {
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return { date: `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`, explicit: true };
    }
  }

  // 2. DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = /\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/.exec(text);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { date: `${year}-${padTwo(month)}-${padTwo(day)}`, explicit: true };
    }
  }

  const defaultYear = Number(todayIso.slice(0, 4)) || new Date().getFullYear();
  const monthNames = Object.keys(MONTH_NAME_MAP).join('|');

  // 3. "3 Dec 2026" or "03 Dec"
  const dayMonthRegex = new RegExp(
    `\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${monthNames})(?:,?\\s+(20\\d{2}))?\\b`,
    'i'
  );
  const dmMatch = dayMonthRegex.exec(text);
  if (dmMatch) {
    const day = Number(dmMatch[1]);
    const month = MONTH_NAME_MAP[dmMatch[2].toLowerCase()];
    const year = dmMatch[3] ? Number(dmMatch[3]) : defaultYear;
    if (month && day >= 1 && day <= 31) {
      return { date: `${year}-${padTwo(month)}-${padTwo(day)}`, explicit: true };
    }
  }

  // 4. "Dec 3, 2026" or "December 3"
  const monthDayRegex = new RegExp(
    `\\b(${monthNames})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(20\\d{2}))?\\b`,
    'i'
  );
  const mdMatch = monthDayRegex.exec(text);
  if (mdMatch) {
    const month = MONTH_NAME_MAP[mdMatch[1].toLowerCase()];
    const day = Number(mdMatch[2]);
    const year = mdMatch[3] ? Number(mdMatch[3]) : defaultYear;
    if (month && day >= 1 && day <= 31) {
      return { date: `${year}-${padTwo(month)}-${padTwo(day)}`, explicit: true };
    }
  }

  // 5. Relative keywords
  if (/\byesterday\b/.test(lower)) {
    return { date: shiftIsoDays(todayIso, -1), explicit: true };
  }
  if (/\btoday\b/.test(lower)) {
    return { date: todayIso, explicit: true };
  }

  return { date: undefined, explicit: false };
}

function parseDurationSnippet(snippet: string): { durationMin: number; durationSec: number } | null {
  const s = snippet.trim();
  if (!s) return null;

  // H:MM:SS
  const hmsMatch = /\b(\d{1,2}):(\d{1,2}):(\d{1,2})\b/.exec(s);
  if (hmsMatch) {
    const totalSec =
      Number(hmsMatch[1]) * 3600 + Number(hmsMatch[2]) * 60 + Number(hmsMatch[3]);
    return {
      durationMin: clampMinutes(Math.floor(totalSec / 60)),
      durationSec: clampSeconds(totalSec % 60),
    };
  }

  // MM:SS
  const msMatch = /\b(\d{1,3}):(\d{2})\b/.exec(s);
  if (msMatch) {
    const totalSec = Number(msMatch[1]) * 60 + Number(msMatch[2]);
    return {
      durationMin: clampMinutes(Math.floor(totalSec / 60)),
      durationSec: clampSeconds(totalSec % 60),
    };
  }

  // X min Y sec / Xm Ys
  const minSecMatch =
    /\b(\d{1,3})\s*(?:minutes?|mins?|m)\b(?:[\s,and]*(\d{1,3})\s*(?:seconds?|secs?|s)\b)?/i.exec(s);
  if (minSecMatch) {
    const mins = Number(minSecMatch[1]);
    const secs = minSecMatch[2] ? Number(minSecMatch[2]) : 0;
    const totalSec = mins * 60 + secs;
    return {
      durationMin: clampMinutes(Math.floor(totalSec / 60)),
      durationSec: clampSeconds(totalSec % 60),
    };
  }

  // Seconds only: "100 sec", "95 seconds", "45s"
  const secOnlyMatch = /\b(\d{1,4})\s*(?:seconds?|secs?|s)\b/i.exec(s);
  if (secOnlyMatch) {
    const totalSec = Number(secOnlyMatch[1]);
    return {
      durationMin: clampMinutes(Math.floor(totalSec / 60)),
      durationSec: clampSeconds(totalSec % 60),
    };
  }

  return null;
}

function cleanLineMarkup(line: string): string {
  return line.replace(/[*_`~]/g, '').trim();
}

/**
 * Pure local parser for WhatsApp updates, free-form clipboard notes, and Web Speech API voice transcripts.
 * ZERO paid APIs — 100% deterministic client-side extraction.
 */
export function parseQuickWorkText(
  rawText: string,
  options: QuickParseOptions
): ParsedWorkLogResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { dateExplicit: false, episodes: [], hasAnyMatch: false };
  }

  const normalized = normalizeSpokenNumbers(trimmed);
  const rawLines = normalized
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // 1. Date
  const dateInfo = parseDateFromText(normalized, options.todayIso);

  // 2. Labeled field extraction (Creations, Corrections, Extra Corrections, Description, Brand, Show)
  let brand: string | undefined;
  let show: string | undefined;
  let creations: string | undefined;
  let corrections: string | undefined;
  let extraCorrections: string | undefined;
  let description: string | undefined;

  const episodes: ParsedEpisodeInput[] = [];
  const consumedEpisodeLines = new Set<number>();

  for (let i = 0; i < rawLines.length; i += 1) {
    const line = cleanLineMarkup(rawLines[i]);
    if (!line || /^[━─═\-_]+$/.test(line)) continue;

    // Skip summary totals lines from WhatsApp exports so they aren't misread as episodes
    if (/^(?:total\s+(?:episodes?|duration)|daily\s+work\s+update)/i.test(line)) {
      continue;
    }

    // Labeled metadata lines
    const brandField = /^(?:brand|platform)\s*[:\-—]\s*(.+)$/i.exec(line);
    if (brandField && brandField[1].trim()) {
      brand = brandField[1].trim();
      continue;
    }

    const showField = /^(?:show|series)\s*[:\-—]\s*(.+)$/i.exec(line);
    if (showField && showField[1].trim()) {
      show = showField[1].trim();
      continue;
    }

    const extraCorrField = /^extra\s+corrections?\s*[:\-—]\s*(.+)$/i.exec(line);
    if (extraCorrField && extraCorrField[1].trim()) {
      extraCorrections = extraCorrField[1].trim();
      continue;
    }

    const corrField = /^(?:corrections?|revisions?)\s*[:\-—]\s*(.+)$/i.exec(line);
    if (corrField && corrField[1].trim()) {
      corrections = corrField[1].trim();
      continue;
    }

    const creatField = /^creations?\s*[:\-—]\s*(.+)$/i.exec(line);
    if (creatField && creatField[1].trim()) {
      creations = creatField[1].trim();
      continue;
    }

    const descField = /^(?:description|notes?|remarks?)\s*[:\-—]\s*(.+)$/i.exec(line);
    if (descField && descField[1].trim()) {
      description = descField[1].trim();
      continue;
    }

    // Check for "Brand — Show" or "Brand - Show" header line (not starting with Ep / bullet / digit)
    if (
      !brand &&
      !show &&
      !/^[•\-\d]/.test(line) &&
      !/^(?:ep|episode)\b/i.test(line)
    ) {
      const dashHeader = /^([A-Za-z0-9 &.'/+]{2,30})\s*(?:—|–|\s-\s|\|)\s*([A-Za-z0-9 &.'/:+-]{2,60})$/.exec(
        line
      );
      if (dashHeader) {
        const left = dashHeader[1].trim();
        const right = dashHeader[2].trim();
        // Ensure right side isn't purely a duration
        if (!parseDurationSnippet(right)) {
          brand = left;
          show = right;
          continue;
        }
      }
    }

    // Episode lines:
    // Pattern A: "Ep 14 2:30", "• Ep 13 — 04:20", "Episode 15 - 01:45", "EP#16 (2m 10s)", "Ep 12 100 sec"
    const epRegex =
      /(?:episodes?|eps?|ep)[\s.#\-]*(\d{1,4})(?:\s*[-—–:>()]|\s|,)*([^;\n]*)/gi;
    let matchedOnLine = false;
    let match: RegExpExecArray | null;

    // Collect all episode occurrences on this line (handles single line with multiple episodes separated by comma/semicolon)
    const segments = line.split(/[;]/);
    for (const seg of segments) {
      epRegex.lastIndex = 0;
      const segMatches: Array<{ epNum: string; index: number; endIndex: number }> = [];
      while ((match = epRegex.exec(seg)) !== null) {
        segMatches.push({
          epNum: match[1],
          index: match.index,
          endIndex: match.index + match[0].length,
        });
        // Prevent infinite loop on empty matches
        if (match[0].length === 0) epRegex.lastIndex += 1;
      }

      if (segMatches.length > 0) {
        // Re-scan cleanly by splitting segment at each episode marker start
        const markerRegex = /(?:episodes?|eps?|ep)[\s.#\-]*(\d{1,4})/gi;
        const markers: Array<{ num: string; start: number; after: number }> = [];
        let mm: RegExpExecArray | null;
        while ((mm = markerRegex.exec(seg)) !== null) {
          markers.push({
            num: mm[1],
            start: mm.index,
            after: mm.index + mm[0].length,
          });
        }

        for (let mIdx = 0; mIdx < markers.length; mIdx += 1) {
          const cur = markers[mIdx];
          const nextStart =
            mIdx + 1 < markers.length ? markers[mIdx + 1].start : seg.length;
          const tail = seg.slice(cur.after, nextStart);
          const dur = parseDurationSnippet(tail);
          episodes.push({
            episodeNo: `Ep ${cur.num}`,
            durationMin: dur?.durationMin ?? 0,
            durationSec: dur?.durationSec ?? 0,
          });
          matchedOnLine = true;
        }
      }
    }

    if (matchedOnLine) {
      consumedEpisodeLines.add(i);
      continue;
    }

    // Pattern B: Arrow shorthand without "Ep": "14 -> 3 min 20 sec" or "14 => 02:15" or "#14 - 2:30"
    const arrowEp = /^[•\-*\s]*#?(\d{1,4})\s*(?:->|=>|→|:|\s-\s)\s*(.+)$/.exec(line);
    if (arrowEp) {
      const dur = parseDurationSnippet(arrowEp[2]);
      if (dur) {
        episodes.push({
          episodeNo: `Ep ${arrowEp[1]}`,
          durationMin: dur.durationMin,
          durationSec: dur.durationSec,
        });
        consumedEpisodeLines.add(i);
        continue;
      }
    }
  }

  // 3. If no labeled episodes found yet, check if the entire text contains a bare duration (e.g., voice: "two minutes twenty seconds")
  if (episodes.length === 0) {
    const bareDur = parseDurationSnippet(normalized);
    if (bareDur && (bareDur.durationMin > 0 || bareDur.durationSec > 0)) {
      episodes.push({
        episodeNo: '',
        durationMin: bareDur.durationMin,
        durationSec: bareDur.durationSec,
      });
    }
  }

  // 4. Inline spoken/text counts for creations / corrections / extra corrections if not already extracted
  if (!extraCorrections) {
    const inlineExtra = /\b(\d+)\s+extra\s+(?:corrections?|revisions?)\b/i.exec(normalized);
    if (inlineExtra) {
      extraCorrections = inlineExtra[1];
    }
  }

  if (!corrections) {
    // Avoid matching "extra correction"
    const cleanedForCorr = normalized.replace(/\b\d+\s+extra\s+(?:corrections?|revisions?)\b/gi, '');
    const inlineCorr = /\b(\d+)\s+(?:corrections?|revisions?)\b/i.exec(cleanedForCorr);
    if (inlineCorr) {
      corrections = inlineCorr[1];
    }
  }

  if (!creations) {
    const inlineCreations = /\b(\d+)\s+creations?\b/i.exec(normalized);
    if (inlineCreations) {
      creations = inlineCreations[1];
    }
  }

  // 5. Match against known past Shows & Brands (case-insensitive, longest match first)
  const lowerFull = cleanLineMarkup(normalized).toLowerCase();

  if (!show && options.knownShows.length > 0) {
    const sortedShows = [...options.knownShows]
      .filter((s) => s.show.trim().length >= 2)
      .sort((a, b) => b.show.length - a.show.length);
    for (const candidate of sortedShows) {
      if (lowerFull.includes(candidate.show.trim().toLowerCase())) {
        show = candidate.show.trim();
        if (!brand) {
          brand = candidate.brand.trim();
        }
        break;
      }
    }
  }

  if (!brand && options.knownBrands.length > 0) {
    const sortedBrands = [...options.knownBrands]
      .filter((b) => b.trim().length >= 2)
      .sort((a, b) => b.length - a.length);
    for (const candidate of sortedBrands) {
      if (lowerFull.includes(candidate.trim().toLowerCase())) {
        brand = candidate.trim();
        break;
      }
    }
  }

  // Normalize matched brand casing to match knownBrands if present
  if (brand && options.knownBrands.length > 0) {
    const exactKnown = options.knownBrands.find(
      (b) => b.trim().toLowerCase() === brand!.trim().toLowerCase()
    );
    if (exactKnown) brand = exactKnown;
  }

  const hasAnyMatch = Boolean(
    episodes.length > 0 ||
      brand ||
      show ||
      creations ||
      corrections ||
      extraCorrections ||
      description ||
      dateInfo.explicit
  );

  return {
    date: dateInfo.date,
    dateExplicit: dateInfo.explicit,
    brand,
    show,
    episodes,
    creations,
    corrections,
    extraCorrections,
    description,
    hasAnyMatch,
  };
}
