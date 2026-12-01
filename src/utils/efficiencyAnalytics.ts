import type { WorkLog } from '../types/workLog';

export type EfficiencyStatusTier = 'clean' | 'moderate' | 'high_rework';
export type EfficiencySortMode = 'most_rework' | 'most_efficient';
export type EfficiencyGroupMode = 'brand' | 'show';

export interface LogEfficiencyBreakdown {
  creationsCount: number;
  correctionsCount: number;
  extraCorrectionsCount: number;
  reworkCount: number;
  totalUnits: number;
  firstPassPct: number;
  reworkPct: number;
}

export interface EfficiencyGroupItem {
  key: string;
  label: string;
  brand: string;
  show?: string;
  logCount: number;
  creationsCount: number;
  correctionsCount: number;
  extraCorrectionsCount: number;
  reworkCount: number;
  totalUnits: number;
  firstPassPct: number;
  correctionsPct: number;
  extraCorrectionsPct: number;
  reworkPct: number;
  isHighRework: boolean;
}

export interface EfficiencyAnalyticsSummary {
  hasData: boolean;
  logCount: number;
  overall: {
    creationsCount: number;
    correctionsCount: number;
    extraCorrectionsCount: number;
    reworkCount: number;
    totalUnits: number;
    firstPassPct: number;
    correctionsPct: number;
    extraCorrectionsPct: number;
    reworkPct: number;
    statusTier: EfficiencyStatusTier;
    statusLabel: 'Clean Pipeline' | 'Moderate Rework' | 'High Rework';
  };
  byBrand: EfficiencyGroupItem[];
  byShow: EfficiencyGroupItem[];
  takeaway: string;
  takeawayByBrand: string;
  takeawayByShow: string;
}

/**
 * Counts production units from a work log's creations, corrections, or extraCorrections field.
 * - Numeric or numeric string (e.g., 3 or "3"): returns Math.max(0, Math.round(num))
 * - Text list (comma / newline / semicolon / bullet separated): counts non-empty valid items,
 *   ignoring empty tokens or lone punctuation placeholders like "." or "-".
 * - Empty / null / undefined: returns 0.
 */
export function countWorkUnits(value: unknown): number {
  if (value === null || value === undefined) return 0;

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 0;
    return Math.max(0, Math.round(value));
  }

  if (typeof value !== 'string') return 0;

  const trimmed = value.trim();
  if (!trimmed) return 0;

  // Pure numeric string (e.g. "3", "0", "4.5")
  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? Math.max(0, Math.round(parsed)) : 0;
  }

  // Split text lists across newlines, commas, semicolons, and bullet characters
  const rawTokens = trimmed.split(/\r?\n|[,;•▪◦]+/);
  let count = 0;

  for (const token of rawTokens) {
    // Strip common leading list markers like "- ", "* ", "1. ", "2) "
    const cleaned = token
      .trim()
      .replace(/^(?:[-*+]\s+|\d+[.)]\s+)/, '')
      .trim();

    if (!cleaned) continue;
    // Ignore lone punctuation placeholders (".", "-", "--", "—", "–", "/", "*")
    if (/^[.\-—–/*•]+$/.test(cleaned)) continue;

    count += 1;
  }

  return count;
}

/**
 * Computes unit counts and percentages for a single WorkLog.
 * If creations, corrections, and extraCorrections are all 0, falls back to
 * Math.max(1, log.episodes?.length || 0) clean first-pass units.
 */
export function calculateLogEfficiency(log: WorkLog): LogEfficiencyBreakdown {
  const rawCreations = countWorkUnits(log.creations);
  const correctionsCount = countWorkUnits(log.corrections);
  const extraCorrectionsCount = countWorkUnits(log.extraCorrections);

  const creationsCount =
    rawCreations === 0 && correctionsCount === 0 && extraCorrectionsCount === 0
      ? Math.max(1, log.episodes?.length || 0)
      : rawCreations;

  const reworkCount = correctionsCount + extraCorrectionsCount;
  const totalUnits = creationsCount + reworkCount;
  const firstPassPct = totalUnits > 0 ? Math.round((creationsCount / totalUnits) * 100) : 100;
  const reworkPct = 100 - firstPassPct;

  return {
    creationsCount,
    correctionsCount,
    extraCorrectionsCount,
    reworkCount,
    totalUnits,
    firstPassPct,
    reworkPct,
  };
}

function computeSegmentPercentages(
  creationsCount: number,
  correctionsCount: number,
  extraCorrectionsCount: number
): {
  firstPassPct: number;
  correctionsPct: number;
  extraCorrectionsPct: number;
  reworkPct: number;
} {
  const reworkCount = correctionsCount + extraCorrectionsCount;
  const totalUnits = creationsCount + reworkCount;

  if (totalUnits <= 0) {
    return {
      firstPassPct: 100,
      correctionsPct: 0,
      extraCorrectionsPct: 0,
      reworkPct: 0,
    };
  }

  const firstPassPct = Math.round((creationsCount / totalUnits) * 100);
  const reworkPct = 100 - firstPassPct;

  if (reworkCount === 0 || reworkPct === 0) {
    return {
      firstPassPct: 100,
      correctionsPct: 0,
      extraCorrectionsPct: 0,
      reworkPct: 0,
    };
  }

  if (extraCorrectionsCount === 0) {
    return {
      firstPassPct,
      correctionsPct: reworkPct,
      extraCorrectionsPct: 0,
      reworkPct,
    };
  }

  if (correctionsCount === 0) {
    return {
      firstPassPct,
      correctionsPct: 0,
      extraCorrectionsPct: reworkPct,
      reworkPct,
    };
  }

  const correctionsPct = Math.round((correctionsCount / reworkCount) * reworkPct);
  const extraCorrectionsPct = reworkPct - correctionsPct;

  return {
    firstPassPct,
    correctionsPct,
    extraCorrectionsPct,
    reworkPct,
  };
}

export function resolveEfficiencyStatus(firstPassPct: number): {
  statusTier: EfficiencyStatusTier;
  statusLabel: 'Clean Pipeline' | 'Moderate Rework' | 'High Rework';
} {
  if (firstPassPct >= 85) {
    return { statusTier: 'clean', statusLabel: 'Clean Pipeline' };
  }
  if (firstPassPct >= 65) {
    return { statusTier: 'moderate', statusLabel: 'Moderate Rework' };
  }
  return { statusTier: 'high_rework', statusLabel: 'High Rework' };
}

export function sortEfficiencyItems(
  items: EfficiencyGroupItem[],
  mode: EfficiencySortMode
): EfficiencyGroupItem[] {
  return [...items].sort((a, b) => {
    if (mode === 'most_rework') {
      if (a.reworkPct !== b.reworkPct) return b.reworkPct - a.reworkPct;
      if (a.reworkCount !== b.reworkCount) return b.reworkCount - a.reworkCount;
      if (a.totalUnits !== b.totalUnits) return b.totalUnits - a.totalUnits;
      return a.label.localeCompare(b.label);
    }

    if (a.firstPassPct !== b.firstPassPct) return b.firstPassPct - a.firstPassPct;
    if (a.creationsCount !== b.creationsCount) return b.creationsCount - a.creationsCount;
    if (a.totalUnits !== b.totalUnits) return b.totalUnits - a.totalUnits;
    return a.label.localeCompare(b.label);
  });
}

function buildTakeaway(
  hasData: boolean,
  overallReworkCount: number,
  groups: EfficiencyGroupItem[]
): string {
  if (!hasData) {
    return 'Log episodes in this range to track your first-pass efficiency.';
  }

  if (overallReworkCount <= 0) {
    return '100% first-pass delivery — zero revisions logged in this range.';
  }

  const topRevisionSource = [...groups]
    .filter((item) => item.reworkCount > 0)
    .sort((a, b) => {
      if (a.reworkCount !== b.reworkCount) return b.reworkCount - a.reworkCount;
      if (a.reworkPct !== b.reworkPct) return b.reworkPct - a.reworkPct;
      return a.label.localeCompare(b.label);
    })[0];

  if (!topRevisionSource) {
    return '100% first-pass delivery — zero revisions logged in this range.';
  }

  const sharePct = Math.max(
    1,
    Math.min(100, Math.round((topRevisionSource.reworkCount / overallReworkCount) * 100))
  );

  return `"${topRevisionSource.label}" accounts for ${sharePct}% of your revisions in this range.`;
}

interface RawBucket {
  key: string;
  label: string;
  brand: string;
  show?: string;
  logCount: number;
  creationsCount: number;
  correctionsCount: number;
  extraCorrectionsCount: number;
}

function finalizeBucket(bucket: RawBucket): EfficiencyGroupItem {
  const reworkCount = bucket.correctionsCount + bucket.extraCorrectionsCount;
  const totalUnits = bucket.creationsCount + reworkCount;
  const pcts = computeSegmentPercentages(
    bucket.creationsCount,
    bucket.correctionsCount,
    bucket.extraCorrectionsCount
  );

  return {
    key: bucket.key,
    label: bucket.label,
    brand: bucket.brand,
    show: bucket.show,
    logCount: bucket.logCount,
    creationsCount: bucket.creationsCount,
    correctionsCount: bucket.correctionsCount,
    extraCorrectionsCount: bucket.extraCorrectionsCount,
    reworkCount,
    totalUnits,
    ...pcts,
    isHighRework: pcts.reworkPct > 30,
  };
}

/**
 * Aggregates client-side First-Pass Efficiency & Rework Ratio metrics across
 * Overall, By Brand, and By Show (grouped by "Brand · Show").
 */
export function computeEfficiencyAnalytics(logs: WorkLog[]): EfficiencyAnalyticsSummary {
  let totalCreations = 0;
  let totalCorrections = 0;
  let totalExtraCorrections = 0;

  const brandMap = new Map<string, RawBucket>();
  const showMap = new Map<string, RawBucket>();

  for (const log of logs) {
    const metrics = calculateLogEfficiency(log);
    totalCreations += metrics.creationsCount;
    totalCorrections += metrics.correctionsCount;
    totalExtraCorrections += metrics.extraCorrectionsCount;

    const brandName = log.brand?.trim() || 'Other';
    const showName = log.show?.trim() || 'Untitled Show';

    const brandKey = brandName.toLowerCase();
    const existingBrand = brandMap.get(brandKey);
    if (!existingBrand) {
      brandMap.set(brandKey, {
        key: brandKey,
        label: brandName,
        brand: brandName,
        logCount: 1,
        creationsCount: metrics.creationsCount,
        correctionsCount: metrics.correctionsCount,
        extraCorrectionsCount: metrics.extraCorrectionsCount,
      });
    } else {
      existingBrand.logCount += 1;
      existingBrand.creationsCount += metrics.creationsCount;
      existingBrand.correctionsCount += metrics.correctionsCount;
      existingBrand.extraCorrectionsCount += metrics.extraCorrectionsCount;
    }

    const showKey = `${brandKey}::${showName.toLowerCase()}`;
    const existingShow = showMap.get(showKey);
    if (!existingShow) {
      showMap.set(showKey, {
        key: showKey,
        label: `${brandName} · ${showName}`,
        brand: brandName,
        show: showName,
        logCount: 1,
        creationsCount: metrics.creationsCount,
        correctionsCount: metrics.correctionsCount,
        extraCorrectionsCount: metrics.extraCorrectionsCount,
      });
    } else {
      existingShow.logCount += 1;
      existingShow.creationsCount += metrics.creationsCount;
      existingShow.correctionsCount += metrics.correctionsCount;
      existingShow.extraCorrectionsCount += metrics.extraCorrectionsCount;
    }
  }

  const hasData = logs.length > 0;
  const totalRework = totalCorrections + totalExtraCorrections;
  const totalUnits = totalCreations + totalRework;
  const overallPcts = computeSegmentPercentages(
    totalCreations,
    totalCorrections,
    totalExtraCorrections
  );
  const status = resolveEfficiencyStatus(overallPcts.firstPassPct);

  const byBrand = sortEfficiencyItems(
    Array.from(brandMap.values()).map(finalizeBucket),
    'most_rework'
  );
  const byShow = sortEfficiencyItems(
    Array.from(showMap.values()).map(finalizeBucket),
    'most_rework'
  );

  const takeawayByBrand = buildTakeaway(hasData, totalRework, byBrand);
  const takeawayByShow = buildTakeaway(hasData, totalRework, byShow);

  return {
    hasData,
    logCount: logs.length,
    overall: {
      creationsCount: totalCreations,
      correctionsCount: totalCorrections,
      extraCorrectionsCount: totalExtraCorrections,
      reworkCount: totalRework,
      totalUnits,
      ...overallPcts,
      ...status,
    },
    byBrand,
    byShow,
    takeaway: takeawayByShow,
    takeawayByBrand,
    takeawayByShow,
  };
}
