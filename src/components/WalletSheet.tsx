import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  FileText,
  SlidersHorizontal,
  Wallet,
} from 'lucide-react';
import type {
  BillingRateConfig,
  CurrencyCode,
  PricingMode,
  WorkLog,
} from '../types/workLog';
import {
  CURRENCY_OPTIONS,
  PRICING_MODE_OPTIONS,
  calculateWalletSummary,
  formatCurrency,
  getCurrencyMeta,
  getPricingModeMeta,
  normalizeBillingRateConfig,
} from '../utils/earningsUtils';
import { formatDurationClock } from '../utils/metrics';
import { BottomSheet } from './BottomSheet';
import { OdometerNumber } from './OdometerNumber';

interface WalletSheetProps {
  isOpen: boolean;
  onClose: () => void;
  logs: WorkLog[];
  brands: string[];
  todayIso: string;
  rateConfig: BillingRateConfig;
  onSaveRateConfig: (next: BillingRateConfig) => Promise<void>;
  onOpenInvoiceGenerator: () => void;
}

export const WalletSheet: React.FC<WalletSheetProps> = ({
  isOpen,
  onClose,
  logs,
  brands,
  todayIso,
  rateConfig,
  onSaveRateConfig,
  onOpenInvoiceGenerator,
}) => {
  const [currency, setCurrency] = useState<CurrencyCode>(rateConfig.currency);
  const [pricingMode, setPricingMode] = useState<PricingMode>(rateConfig.pricingMode);
  const [baseRateInput, setBaseRateInput] = useState<string>(
    rateConfig.baseRate > 0 ? String(rateConfig.baseRate) : ''
  );
  const [brandOverridesInput, setBrandOverridesInput] = useState<Record<string, string>>({});
  const [overridesOpen, setOverridesOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Sync draft state when opening
  useEffect(() => {
    if (isOpen) {
      setCurrency(rateConfig.currency);
      setPricingMode(rateConfig.pricingMode);
      setBaseRateInput(rateConfig.baseRate > 0 ? String(rateConfig.baseRate) : '');
      const mapped: Record<string, string> = {};
      for (const [k, v] of Object.entries(rateConfig.brandOverrides || {})) {
        mapped[k] = String(v);
      }
      setBrandOverridesInput(mapped);
    }
  }, [isOpen, rateConfig]);

  // All unique brands across settings + logged work
  const allBrands = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of brands) {
      const t = b.trim();
      if (t) map.set(t.toLowerCase(), t);
    }
    for (const log of logs) {
      const t = log.brand?.trim();
      if (t && !map.has(t.toLowerCase())) map.set(t.toLowerCase(), t);
    }
    return Array.from(map.values());
  }, [brands, logs]);

  // Build live preview config so OdometerNumber updates instantaneously as user adjusts pricing
  const liveConfig: BillingRateConfig = useMemo(() => {
    const parsedBase = Number.parseFloat(baseRateInput);
    const safeBase = Number.isFinite(parsedBase) && parsedBase >= 0 ? parsedBase : 0;

    const overrides: Record<string, number> = {};
    for (const [k, rawVal] of Object.entries(brandOverridesInput)) {
      if (rawVal.trim() === '') continue;
      const num = Number.parseFloat(rawVal);
      if (Number.isFinite(num) && num >= 0) {
        overrides[k] = num;
      }
    }

    return normalizeBillingRateConfig({
      currency,
      pricingMode,
      baseRate: safeBase,
      brandOverrides: overrides,
      upiOrPaymentNote: rateConfig.upiOrPaymentNote,
    });
  }, [currency, pricingMode, baseRateInput, brandOverridesInput, rateConfig.upiOrPaymentNote]);

  const wallet = useMemo(
    () => calculateWalletSummary(logs, liveConfig, todayIso),
    [logs, liveConfig, todayIso]
  );

  const currencyMeta = getCurrencyMeta(currency);
  const modeMeta = getPricingModeMeta(pricingMode);

  const isDirty = useMemo(() => {
    return (
      liveConfig.currency !== rateConfig.currency ||
      liveConfig.pricingMode !== rateConfig.pricingMode ||
      liveConfig.baseRate !== rateConfig.baseRate ||
      JSON.stringify(liveConfig.brandOverrides) !== JSON.stringify(rateConfig.brandOverrides || {})
    );
  }, [liveConfig, rateConfig]);

  const handleSaveRates = async () => {
    setSaving(true);
    try {
      await onSaveRateConfig(liveConfig);
    } finally {
      setSaving(false);
    }
  };

  const brandBreakdown =
    wallet.byBrandThisMonth.length > 0 ? wallet.byBrandThisMonth : wallet.byBrandAllTime;
  const breakdownScopeLabel =
    wallet.byBrandThisMonth.length > 0 ? 'This Month by Brand' : 'All-Time by Brand';

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Wallet & Earnings"
      subtitle="Real-time creator income · Private on-device & account sync"
      maxWidthClass="md:max-w-2xl"
      testId="wallet-sheet"
    >
      <div className="space-y-5">
        {/* Hero Balance Card — This Month's Earnings */}
        <div className="rounded-[24px] p-5 bg-[#111114] dark:bg-gradient-to-b dark:from-[#1B1B20] dark:to-[#131316] text-white border border-zinc-800 dark:border-white/[0.09] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-400">
              <Wallet className="w-4 h-4 text-[#E5F73B]" aria-hidden="true" />
              <span>This Month&apos;s Earnings</span>
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white/[0.07] font-mono text-[11px] font-semibold text-[#E5F73B] tabular-nums">
              {wallet.hasRate
                ? `${formatCurrency(liveConfig.baseRate, currency)} ${modeMeta.shortUnit}`
                : 'Set rate below'}
            </span>
          </div>

          <div>
            <div
              data-testid="wallet-month-hero"
              className="font-mono text-3xl sm:text-4xl font-extrabold tracking-tight text-white tabular-nums"
            >
              <OdometerNumber value={formatCurrency(wallet.thisMonthEarnings, currency)} />
            </div>
            <p className="text-xs text-zinc-400 mt-1 font-mono tabular-nums">
              {wallet.thisMonthEpisodes}{' '}
              {wallet.thisMonthEpisodes === 1 ? 'episode' : 'episodes'} ·{' '}
              {formatDurationClock(wallet.thisMonthSeconds)} logged this month
            </p>
          </div>

          {/* Compact 3-Stat Strip: Today / This Week / All-Time */}
          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/[0.08]">
            <div className="rounded-2xl bg-white/[0.04] px-2.5 py-2.5 min-w-0">
              <p className="text-[10px] uppercase tracking-wider font-semibold text-zinc-400 truncate">
                Today
              </p>
              <p className="font-mono text-[11px] sm:text-sm tracking-tight font-bold text-white mt-0.5 tabular-nums whitespace-nowrap overflow-hidden text-ellipsis">
                {formatCurrency(wallet.todayEarnings, currency)}
              </p>
            </div>
            <div className="rounded-2xl bg-white/[0.04] px-2.5 py-2.5 min-w-0">
              <p className="text-[10px] uppercase tracking-wider font-semibold text-zinc-400 truncate">
                This Week
              </p>
              <p className="font-mono text-[11px] sm:text-sm tracking-tight font-bold text-white mt-0.5 tabular-nums whitespace-nowrap overflow-hidden text-ellipsis">
                {formatCurrency(wallet.thisWeekEarnings, currency)}
              </p>
            </div>
            <div className="rounded-2xl bg-white/[0.04] px-2.5 py-2.5 min-w-0">
              <p className="text-[10px] uppercase tracking-wider font-semibold text-zinc-400 truncate">
                All-Time
              </p>
              <p className="font-mono text-[11px] sm:text-sm tracking-tight font-bold text-[#E5F73B] mt-0.5 tabular-nums whitespace-nowrap overflow-hidden text-ellipsis">
                {formatCurrency(wallet.allTimeEarnings, currency)}
              </p>
            </div>
          </div>
        </div>

        {/* User-Defined Pricing Controls */}
        <section className="rounded-[22px] fl-nested p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[11px] uppercase tracking-wider font-bold text-zinc-500 dark:text-zinc-400">
              Custom Pricing Controls
            </h3>
            {isDirty && (
              <span className="text-[11px] font-semibold text-[#5F6E00] dark:text-[#E5F73B]">
                Unsaved changes
              </span>
            )}
          </div>

          {/* Currency Selector */}
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Currency
            </span>
            <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Currency selector">
              {CURRENCY_OPTIONS.map((opt) => {
                const active = currency === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCurrency(opt.code)}
                    className={`h-9 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#E5F73B] text-[#09090B] border-[#E5F73B]'
                        : 'bg-white dark:bg-[#141418] text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-white/10 hover:border-zinc-400 dark:hover:border-white/25'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pricing Mode Segmented Toggle */}
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Pricing Mode
            </span>
            <div
              className="grid grid-cols-3 p-1 rounded-full bg-white dark:bg-[#131317] border border-zinc-200 dark:border-white/10 gap-1"
              role="group"
              aria-label="Pricing mode"
            >
              {PRICING_MODE_OPTIONS.map((opt) => {
                const active = pricingMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPricingMode(opt.id)}
                    className={`h-9 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#E5F73B] text-[#09090B] shadow-xs'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Default Base Rate Input */}
          <div className="space-y-1.5">
            <label
              htmlFor="wallet-base-rate"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
            >
              Default Base Rate ({modeMeta.label})
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm font-bold text-zinc-500 dark:text-zinc-400">
                {currencyMeta.symbol}
              </span>
              <input
                id="wallet-base-rate"
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                value={baseRateInput}
                onChange={(e) => setBaseRateInput(e.target.value)}
                placeholder={modeMeta.placeholder}
                className="w-full h-11 pl-9 pr-16 rounded-[16px] bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/10 font-mono text-[16px] sm:text-sm font-bold tabular-nums text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                {modeMeta.shortUnit}
              </span>
            </div>
          </div>

          {/* Optional Per-Brand Rate Overrides Accordion */}
          <div className="pt-2 border-t border-zinc-200/80 dark:border-white/[0.08]">
            <button
              type="button"
              aria-expanded={overridesOpen}
              onClick={() => setOverridesOpen((v) => !v)}
              className="w-full flex items-center justify-between gap-2 py-1 text-xs font-bold text-zinc-700 dark:text-zinc-200 hover:text-zinc-950 dark:hover:text-[#E5F73B] transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#5F6E00] dark:text-[#E5F73B]" aria-hidden="true" />
                <span>Per-Brand Rate Overrides</span>
                {Object.keys(liveConfig.brandOverrides).length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#E5F73B]/20 text-[#5C6600] dark:text-[#E5F73B] font-mono text-[10px]">
                    {Object.keys(liveConfig.brandOverrides).length} custom
                  </span>
                )}
              </span>
              {overridesOpen ? (
                <ChevronUp className="w-4 h-4 text-zinc-400" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4 text-zinc-400" aria-hidden="true" />
              )}
            </button>

            {overridesOpen && (
              <div className="mt-3 space-y-2.5 animate-panel-enter">
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Leave blank to use your default base rate ({currencyMeta.symbol}
                  {liveConfig.baseRate} {modeMeta.shortUnit}).
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {allBrands.map((b) => (
                    <div
                      key={b}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-white dark:bg-[#141418] border border-zinc-200/90 dark:border-white/[0.08]"
                    >
                      <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 truncate">
                        {b}
                      </span>
                      <div className="relative w-28 shrink-0">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono text-xs text-zinc-400">
                          {currencyMeta.symbol}
                        </span>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          inputMode="decimal"
                          aria-label={`${b} custom rate`}
                          value={brandOverridesInput[b] ?? ''}
                          onChange={(e) =>
                            setBrandOverridesInput((prev) => ({
                              ...prev,
                              [b]: e.target.value,
                            }))
                          }
                          placeholder={String(liveConfig.baseRate || 0)}
                          className="w-full h-8 pl-6 pr-2 rounded-xl fl-nested font-mono text-xs font-bold tabular-nums text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveRates()}
            className="w-full h-11 rounded-full bg-[#E5F73B] hover:bg-[#D8EB2B] text-[#09090B] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
          >
            <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
            <span>{saving ? 'Saving Rates...' : 'Save Pricing Settings'}</span>
          </button>
        </section>

        {/* Compact Earnings by Brand Breakdown */}
        {brandBreakdown.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between px-0.5">
              <h3 className="text-[11px] uppercase tracking-wider font-bold text-zinc-500 dark:text-zinc-400">
                {breakdownScopeLabel}
              </h3>
              <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                {brandBreakdown.length} {brandBreakdown.length === 1 ? 'brand' : 'brands'}
              </span>
            </div>

            <div className="space-y-2">
              {brandBreakdown.map((item) => (
                <div
                  key={item.brand}
                  className="rounded-[18px] fl-nested px-3.5 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs sm:text-sm font-bold text-zinc-950 dark:text-white truncate">
                        {item.brand}
                      </span>
                      {item.isCustomRate && (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#E5F73B]/20 text-[#5C6600] dark:text-[#E5F73B] font-mono text-[10px] font-bold">
                          Custom
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                      {item.episodeCount} {item.episodeCount === 1 ? 'ep' : 'eps'} ·{' '}
                      {formatDurationClock(item.totalSeconds)} ·{' '}
                      {formatCurrency(item.appliedRate, currency)} {modeMeta.shortUnit}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="font-mono text-sm font-extrabold text-zinc-950 dark:text-[#E5F73B] tabular-nums">
                      {formatCurrency(item.earnings, currency)}
                    </p>
                    <p className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {item.sharePercent}%
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Direct CTA to Invoice Generator */}
        <button
          type="button"
          onClick={async () => {
            if (isDirty) {
              await onSaveRateConfig(liveConfig);
            }
            onOpenInvoiceGenerator();
          }}
          className="w-full h-12 px-5 rounded-full bg-[#111114] dark:bg-[#1E1E26] hover:bg-zinc-800 dark:hover:bg-[#272732] text-white border border-zinc-800 dark:border-white/10 flex items-center justify-between gap-3 text-sm font-bold transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2.5">
            <FileText className="w-4 h-4 text-[#E5F73B]" aria-hidden="true" />
            <span>Generate Invoice</span>
          </span>
          <span className="w-8 h-8 rounded-full bg-[#E5F73B] text-[#09090B] flex items-center justify-center shrink-0">
            <ArrowRight className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
          </span>
        </button>
      </div>
    </BottomSheet>
  );
};
