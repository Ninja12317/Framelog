import type {
  BillingRateConfig,
  CurrencyCode,
  PricingMode,
  WorkLog,
} from '../types/workLog';
import { parseLocalIsoDate, shiftIsoDays } from './metrics';
import { getIstDateIso } from './episodeUtils';

export const RATE_CONFIG_STORAGE_KEY = 'framelog_rate_config';

export const CURRENCY_OPTIONS: Array<{
  code: CurrencyCode;
  symbol: string;
  pdfPrefix: string;
  label: string;
  locale: string;
}> = [
  { code: 'INR', symbol: '₹', pdfPrefix: 'INR ', label: '₹ INR', locale: 'en-IN' },
  { code: 'USD', symbol: '$', pdfPrefix: '$', label: '$ USD', locale: 'en-US' },
  { code: 'EUR', symbol: '€', pdfPrefix: 'EUR ', label: '€ EUR', locale: 'en-IE' },
  { code: 'GBP', symbol: '£', pdfPrefix: 'GBP ', label: '£ GBP', locale: 'en-GB' },
];

export const PRICING_MODE_OPTIONS: Array<{
  id: PricingMode;
  label: string;
  shortUnit: string;
  placeholder: string;
}> = [
  { id: 'per_minute', label: 'Per Minute', shortUnit: '/ min', placeholder: 'e.g. 250' },
  { id: 'per_second', label: 'Per Second', shortUnit: '/ sec', placeholder: 'e.g. 4.2' },
  { id: 'per_episode', label: 'Per Episode', shortUnit: '/ ep', placeholder: 'e.g. 500' },
];

export const DEFAULT_BILLING_RATE_CONFIG: BillingRateConfig = {
  currency: 'INR',
  pricingMode: 'per_minute',
  baseRate: 0,
  brandOverrides: {},
  upiOrPaymentNote: '',
};

export function normalizeBillingRateConfig(
  raw: Partial<BillingRateConfig> | null | undefined
): BillingRateConfig {
  const validCurrencies: CurrencyCode[] = ['INR', 'USD', 'EUR', 'GBP'];
  const validModes: PricingMode[] = ['per_minute', 'per_second', 'per_episode'];

  const currency: CurrencyCode =
    raw?.currency && validCurrencies.includes(raw.currency) ? raw.currency : 'INR';
  const pricingMode: PricingMode =
    raw?.pricingMode && validModes.includes(raw.pricingMode)
      ? raw.pricingMode
      : 'per_minute';

  const rawRate = Number(raw?.baseRate ?? 0);
  const baseRate = Number.isFinite(rawRate) && rawRate >= 0 ? rawRate : 0;

  const brandOverrides: Record<string, number> = {};
  if (raw?.brandOverrides && typeof raw.brandOverrides === 'object') {
    for (const [k, v] of Object.entries(raw.brandOverrides)) {
      const key = k.trim();
      const num = Number(v);
      if (key && Number.isFinite(num) && num >= 0) {
        brandOverrides[key] = num;
      }
    }
  }

  return {
    currency,
    pricingMode,
    baseRate,
    brandOverrides,
    upiOrPaymentNote: typeof raw?.upiOrPaymentNote === 'string' ? raw.upiOrPaymentNote : '',
  };
}

export function readStoredRateConfig(): BillingRateConfig {
  if (typeof window === 'undefined') return { ...DEFAULT_BILLING_RATE_CONFIG };
  try {
    const raw = window.localStorage.getItem(RATE_CONFIG_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_BILLING_RATE_CONFIG };
    const parsed = JSON.parse(raw) as Partial<BillingRateConfig>;
    return normalizeBillingRateConfig(parsed);
  } catch {
    return { ...DEFAULT_BILLING_RATE_CONFIG };
  }
}

export function saveStoredRateConfig(config: BillingRateConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      RATE_CONFIG_STORAGE_KEY,
      JSON.stringify(normalizeBillingRateConfig(config))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function getCurrencyMeta(code: CurrencyCode) {
  return CURRENCY_OPTIONS.find((c) => c.code === code) ?? CURRENCY_OPTIONS[0];
}

export function getPricingModeMeta(mode: PricingMode) {
  return PRICING_MODE_OPTIONS.find((m) => m.id === mode) ?? PRICING_MODE_OPTIONS[0];
}

/**
 * Resolves the effective numeric rate for a given Brand (case-insensitive override match).
 */
export function resolveRateForBrand(
  brand: string,
  config: BillingRateConfig
): { rate: number; isCustom: boolean } {
  const target = brand.trim().toLowerCase();
  if (target && config.brandOverrides) {
    for (const [key, val] of Object.entries(config.brandOverrides)) {
      if (key.trim().toLowerCase() === target && Number.isFinite(val) && val >= 0) {
        return { rate: val, isCustom: true };
      }
    }
  }
  return {
    rate: Number.isFinite(config.baseRate) && config.baseRate >= 0 ? config.baseRate : 0,
    isCustom: false,
  };
}

/**
 * Calculates earnings for a single WorkLog entry based on the configured pricing mode and rate.
 */
export function calculateLogEarnings(log: WorkLog, config: BillingRateConfig): number {
  const { rate } = resolveRateForBrand(log.brand, config);
  if (rate <= 0) return 0;

  const totalSeconds = Math.max(0, log.totalDurationSeconds || 0);
  const episodesCount = Math.max(0, log.episodes?.length || 0);

  if (config.pricingMode === 'per_minute') {
    return (totalSeconds / 60) * rate;
  }
  if (config.pricingMode === 'per_second') {
    return totalSeconds * rate;
  }
  return episodesCount * rate;
}

export function hasConfiguredRate(config: BillingRateConfig): boolean {
  if (config.baseRate > 0) return true;
  return Object.values(config.brandOverrides || {}).some((v) => Number.isFinite(v) && v > 0);
}

/**
 * Formats currency amounts cleanly for UI and WhatsApp (drops `.00` on whole amounts,
 * keeps 2 decimals when fractional).
 */
export function formatCurrency(amount: number, currency: CurrencyCode): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  const meta = getCurrencyMeta(currency);
  const rounded = Math.round(safe * 100) / 100;
  const hasDecimals = Math.abs(rounded - Math.round(rounded)) > 0.001;

  try {
    const formattedNumber = new Intl.NumberFormat(meta.locale, {
      minimumFractionDigits: hasDecimals ? 2 : 0,
      maximumFractionDigits: 2,
    }).format(rounded);
    return `${meta.symbol}${formattedNumber}`;
  } catch {
    return `${meta.symbol}${hasDecimals ? rounded.toFixed(2) : Math.round(rounded)}`;
  }
}

/**
 * PDF-safe currency formatter (avoids missing Unicode ₹ glyph in standard Helvetica jsPDF font).
 */
export function formatCurrencyPdf(amount: number, currency: CurrencyCode): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  const meta = getCurrencyMeta(currency);
  const rounded = Math.round(safe * 100) / 100;
  const hasDecimals = Math.abs(rounded - Math.round(rounded)) > 0.001;

  try {
    const formattedNumber = new Intl.NumberFormat(meta.locale, {
      minimumFractionDigits: hasDecimals ? 2 : 0,
      maximumFractionDigits: 2,
    }).format(rounded);
    return `${meta.pdfPrefix}${formattedNumber}`;
  } catch {
    return `${meta.pdfPrefix}${hasDecimals ? rounded.toFixed(2) : Math.round(rounded)}`;
  }
}

export interface BrandEarningsItem {
  brand: string;
  earnings: number;
  totalSeconds: number;
  episodeCount: number;
  logCount: number;
  appliedRate: number;
  isCustomRate: boolean;
  sharePercent: number;
}

export interface WalletEarningsSummary {
  todayEarnings: number;
  thisWeekEarnings: number;
  thisMonthEarnings: number;
  allTimeEarnings: number;
  thisMonthSeconds: number;
  thisMonthEpisodes: number;
  byBrandThisMonth: BrandEarningsItem[];
  byBrandAllTime: BrandEarningsItem[];
  hasRate: boolean;
}

function buildBrandEarningsBreakdown(
  logs: WorkLog[],
  config: BillingRateConfig
): BrandEarningsItem[] {
  const map = new Map<
    string,
    {
      brand: string;
      earnings: number;
      totalSeconds: number;
      episodeCount: number;
      logCount: number;
    }
  >();

  let grandTotal = 0;

  for (const log of logs) {
    const brandName = log.brand?.trim() || 'Other';
    const key = brandName.toLowerCase();
    const earned = calculateLogEarnings(log, config);
    grandTotal += earned;

    const prev = map.get(key) ?? {
      brand: brandName,
      earnings: 0,
      totalSeconds: 0,
      episodeCount: 0,
      logCount: 0,
    };
    prev.earnings += earned;
    prev.totalSeconds += Math.max(0, log.totalDurationSeconds || 0);
    prev.episodeCount += log.episodes?.length || 0;
    prev.logCount += 1;
    map.set(key, prev);
  }

  return Array.from(map.values())
    .map((item) => {
      const { rate, isCustom } = resolveRateForBrand(item.brand, config);
      return {
        ...item,
        appliedRate: rate,
        isCustomRate: isCustom,
        sharePercent: grandTotal > 0 ? Math.round((item.earnings / grandTotal) * 100) : 0,
      };
    })
    .sort((a, b) =>
      b.earnings !== a.earnings ? b.earnings - a.earnings : b.totalSeconds - a.totalSeconds
    );
}

/**
 * Computes real-time Creator Wallet metrics (Today, This Week, This Month, All-Time)
 * and per-brand earnings breakdowns entirely client-side.
 */
export function calculateWalletSummary(
  logs: WorkLog[],
  config: BillingRateConfig,
  todayIstIso: string = getIstDateIso()
): WalletEarningsSummary {
  const today = parseLocalIsoDate(todayIstIso);
  const weekStartIso = shiftIsoDays(todayIstIso, -today.getDay());
  const weekEndIso = shiftIsoDays(weekStartIso, 6);
  const monthPrefix = `${todayIstIso.slice(0, 7)}-`;

  let todayEarnings = 0;
  let thisWeekEarnings = 0;
  let thisMonthEarnings = 0;
  let allTimeEarnings = 0;
  let thisMonthSeconds = 0;
  let thisMonthEpisodes = 0;

  const thisMonthLogs: WorkLog[] = [];

  for (const log of logs) {
    const earned = calculateLogEarnings(log, config);
    allTimeEarnings += earned;

    if (log.date === todayIstIso) {
      todayEarnings += earned;
    }
    if (log.date >= weekStartIso && log.date <= weekEndIso) {
      thisWeekEarnings += earned;
    }
    if (log.date.startsWith(monthPrefix)) {
      thisMonthEarnings += earned;
      thisMonthSeconds += Math.max(0, log.totalDurationSeconds || 0);
      thisMonthEpisodes += log.episodes?.length || 0;
      thisMonthLogs.push(log);
    }
  }

  return {
    todayEarnings,
    thisWeekEarnings,
    thisMonthEarnings,
    allTimeEarnings,
    thisMonthSeconds,
    thisMonthEpisodes,
    byBrandThisMonth: buildBrandEarningsBreakdown(thisMonthLogs, config),
    byBrandAllTime: buildBrandEarningsBreakdown(logs, config),
    hasRate: hasConfiguredRate(config),
  };
}
