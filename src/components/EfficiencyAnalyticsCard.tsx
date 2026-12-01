import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownWideNarrow,
  CheckCircle2,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import type { WorkLog } from '../types/workLog';
import {
  computeEfficiencyAnalytics,
  sortEfficiencyItems,
  type EfficiencyGroupMode,
  type EfficiencySortMode,
  type EfficiencyStatusTier,
} from '../utils/efficiencyAnalytics';
import { OdometerNumber } from './OdometerNumber';

interface EfficiencyAnalyticsCardProps {
  logs: WorkLog[];
}

function getStatusBadgeClasses(tier: EfficiencyStatusTier): string {
  switch (tier) {
    case 'clean':
      return 'bg-[#5F6E00]/12 text-[#4A5700] border-[#5F6E00]/25 dark:bg-[#E5F73B]/15 dark:text-[#E5F73B] dark:border-[#E5F73B]/30';
    case 'moderate':
      return 'bg-amber-500/12 text-amber-800 border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30';
    case 'high_rework':
      return 'bg-rose-500/12 text-rose-700 border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30';
  }
}

export const EfficiencyAnalyticsCard: React.FC<EfficiencyAnalyticsCardProps> = React.memo(
  ({ logs }) => {
    const [groupMode, setGroupMode] = useState<EfficiencyGroupMode>('brand');
    const [sortMode, setSortMode] = useState<EfficiencySortMode>('most_rework');

    const analytics = useMemo(() => computeEfficiencyAnalytics(logs), [logs]);

    const visibleRows = useMemo(() => {
      const source = groupMode === 'brand' ? analytics.byBrand : analytics.byShow;
      return sortEfficiencyItems(source, sortMode);
    }, [analytics.byBrand, analytics.byShow, groupMode, sortMode]);

    const activeTakeaway =
      groupMode === 'brand' ? analytics.takeawayByBrand : analytics.takeawayByShow;

    const { overall } = analytics;

    return (
      <section
        aria-labelledby="efficiency-card-heading"
        data-testid="efficiency-analytics-card"
        className="fl-card p-5 sm:p-6 space-y-5 min-w-0"
      >
        {/* Header + Status Badge */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full fl-nested flex items-center justify-center shrink-0 text-[#5F6E00] dark:text-[#E5F73B]">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              </span>
              <h2
                id="efficiency-card-heading"
                className="text-[15px] sm:text-base font-bold text-zinc-950 dark:text-white leading-snug whitespace-nowrap"
              >
                First-Pass Efficiency
              </h2>
            </div>

            {analytics.hasData && (
              <span
                data-testid="efficiency-status-badge"
                className={`inline-flex items-center h-7 px-2.5 sm:px-3 rounded-full border text-[11px] font-bold tracking-tight whitespace-nowrap shrink-0 ${getStatusBadgeClasses(
                  overall.statusTier
                )}`}
              >
                {overall.statusLabel}
              </span>
            )}
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 pl-9 sm:pl-[42px]">
            Fresh output vs. corrections &amp; extra rework in selected range
          </p>
        </div>

        {!analytics.hasData ? (
          <div className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
            No episodes logged in this timeframe to calculate first-pass efficiency.
          </div>
        ) : (
          <>
            {/* Overall Score Hero + 3-Segment Stacked Bar */}
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1.5">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span
                    data-testid="efficiency-overall-pct"
                    className="font-mono text-3xl sm:text-4xl font-extrabold tracking-tight text-[#5F6E00] dark:text-[#E5F73B] tabular-nums leading-none"
                  >
                    <OdometerNumber value={`${overall.firstPassPct}%`} />
                  </span>
                  <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                    Fresh Output
                  </span>
                </div>

                <div className="flex items-baseline gap-1.5 font-mono text-xs sm:text-sm tabular-nums">
                  <span className="text-zinc-400 dark:text-zinc-500">vs</span>
                  <span
                    className={`font-bold ${
                      overall.reworkPct > 30
                        ? 'text-rose-600 dark:text-rose-400'
                        : overall.reworkPct > 0
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {overall.reworkPct}% Rework
                  </span>
                </div>
              </div>

              {/* 3-Segment Stacked Bar */}
              <div
                role="img"
                aria-label={`Overall pipeline ratio: ${overall.firstPassPct}% Fresh Output, ${overall.correctionsPct}% Corrections, ${overall.extraCorrectionsPct}% Extra Corrections`}
                className="h-3 w-full rounded-full bg-zinc-200/80 dark:bg-white/[0.06] overflow-hidden flex gap-[2px]"
              >
                {overall.firstPassPct > 0 && (
                  <div
                    className="h-full bg-[#5F6E00] dark:bg-[#E5F73B] transition-all duration-300 first:rounded-l-full last:rounded-r-full"
                    style={{ width: `${overall.firstPassPct}%` }}
                  />
                )}
                {overall.correctionsPct > 0 && (
                  <div
                    className="h-full bg-[#F59E0B] transition-all duration-300 first:rounded-l-full last:rounded-r-full"
                    style={{ width: `${overall.correctionsPct}%` }}
                  />
                )}
                {overall.extraCorrectionsPct > 0 && (
                  <div
                    className="h-full bg-[#F43F5E] transition-all duration-300 first:rounded-l-full last:rounded-r-full"
                    style={{ width: `${overall.extraCorrectionsPct}%` }}
                  />
                )}
              </div>

              {/* Compact Inline Legend with Exact Unit Totals */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-zinc-600 dark:text-zinc-400">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="w-2.5 h-2.5 rounded-[3px] bg-[#5F6E00] dark:bg-[#E5F73B] shrink-0"
                  />
                  <span>Fresh</span>
                  <span className="font-mono font-bold text-zinc-950 dark:text-white tabular-nums">
                    {overall.creationsCount}
                  </span>
                </span>

                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="w-2.5 h-2.5 rounded-[3px] bg-[#F59E0B] shrink-0"
                  />
                  <span>Corrections</span>
                  <span className="font-mono font-bold text-zinc-950 dark:text-white tabular-nums">
                    {overall.correctionsCount}
                  </span>
                </span>

                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="w-2.5 h-2.5 rounded-[3px] bg-[#F43F5E] shrink-0"
                  />
                  <span>Extra</span>
                  <span className="font-mono font-bold text-zinc-950 dark:text-white tabular-nums">
                    {overall.extraCorrectionsCount}
                  </span>
                </span>
              </div>
            </div>

            {/* Interactive Breakdown Controls: By Brand | By Show + Most Rework | Most Efficient */}
            <div
              data-no-swipe="true"
              className="pt-4 border-t border-zinc-200/80 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-2.5"
            >
              {/* Segmented Group Toggle */}
              <div
                role="tablist"
                aria-label="Group efficiency breakdown"
                className="inline-flex items-center p-1 rounded-full fl-nested gap-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={groupMode === 'brand'}
                  onClick={() => setGroupMode('brand')}
                  className={`h-8 px-3.5 rounded-full text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    groupMode === 'brand'
                      ? 'bg-[#111114] text-[#E5F73B] dark:bg-[#E5F73B] dark:text-[#09090B]'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  By Brand
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={groupMode === 'show'}
                  onClick={() => setGroupMode('show')}
                  className={`h-8 px-3.5 rounded-full text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    groupMode === 'show'
                      ? 'bg-[#111114] text-[#E5F73B] dark:bg-[#E5F73B] dark:text-[#09090B]'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  By Show
                </button>
              </div>

              {/* Sort Pill Selector */}
              <div
                role="group"
                aria-label="Sort efficiency rows"
                className="inline-flex items-center p-1 rounded-full fl-nested gap-1"
              >
                <button
                  type="button"
                  aria-pressed={sortMode === 'most_rework'}
                  onClick={() => setSortMode('most_rework')}
                  className={`h-8 px-3 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    sortMode === 'most_rework'
                      ? 'bg-white dark:bg-[#2A2A33] text-zinc-950 dark:text-white shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  <ArrowDownWideNarrow className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Most Rework</span>
                </button>
                <button
                  type="button"
                  aria-pressed={sortMode === 'most_efficient'}
                  onClick={() => setSortMode('most_efficient')}
                  className={`h-8 px-3 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    sortMode === 'most_efficient'
                      ? 'bg-white dark:bg-[#2A2A33] text-zinc-950 dark:text-white shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Most Efficient</span>
                </button>
              </div>
            </div>

            {/* Per-Brand / Per-Show Rows */}
            <div data-testid="efficiency-rows-list" className="space-y-2.5">
              {visibleRows.map((item) => (
                <div
                  key={item.key}
                  className="rounded-2xl fl-nested p-3.5 sm:p-4 space-y-2 min-w-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className="text-sm font-bold text-zinc-950 dark:text-white truncate">
                        {item.label}
                      </span>
                      {item.isHighRework && (
                        <span className="inline-flex items-center h-5 px-2 rounded-full bg-rose-500/12 dark:bg-rose-500/15 border border-rose-500/25 text-rose-700 dark:text-rose-300 text-[10px] font-bold whitespace-nowrap shrink-0">
                          High Rework
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 font-mono text-xs tabular-nums shrink-0">
                      <span className="font-bold text-[#5F6E00] dark:text-[#E5F73B]">
                        {item.firstPassPct}%
                      </span>
                      <span className="text-zinc-400 dark:text-zinc-600" aria-hidden="true">
                        /
                      </span>
                      <span
                        className={`font-semibold ${
                          item.isHighRework
                            ? 'text-rose-600 dark:text-rose-400'
                            : item.reworkPct > 0
                            ? 'text-amber-700 dark:text-amber-300'
                            : 'text-zinc-500 dark:text-zinc-400'
                        }`}
                      >
                        {item.reworkPct}% rework
                      </span>
                    </div>
                  </div>

                  {/* Proportional Tri-Segment Progress Bar */}
                  <div className="h-2 w-full rounded-full bg-zinc-200/80 dark:bg-white/[0.06] overflow-hidden flex gap-[1.5px]">
                    {item.firstPassPct > 0 && (
                      <div
                        className="h-full bg-[#5F6E00] dark:bg-[#E5F73B] transition-all duration-300 first:rounded-l-full last:rounded-r-full"
                        style={{ width: `${item.firstPassPct}%` }}
                      />
                    )}
                    {item.correctionsPct > 0 && (
                      <div
                        className="h-full bg-[#F59E0B] transition-all duration-300 first:rounded-l-full last:rounded-r-full"
                        style={{ width: `${item.correctionsPct}%` }}
                      />
                    )}
                    {item.extraCorrectionsPct > 0 && (
                      <div
                        className="h-full bg-[#F43F5E] transition-all duration-300 first:rounded-l-full last:rounded-r-full"
                        style={{ width: `${item.extraCorrectionsPct}%` }}
                      />
                    )}
                  </div>

                  {/* Exact Unit Breakdown */}
                  <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {item.creationsCount} fresh · {item.correctionsCount} corr ·{' '}
                    {item.extraCorrectionsCount} extra
                  </p>
                </div>
              ))}
            </div>

            {/* Automated 1-Line Creator Takeaway Footer */}
            <div
              data-testid="efficiency-takeaway"
              className="pt-3.5 border-t border-zinc-200/80 dark:border-white/[0.08] flex items-start gap-2 text-xs text-zinc-700 dark:text-zinc-300"
            >
              {overall.reworkCount > 0 ? (
                <AlertTriangle
                  className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              ) : (
                <CheckCircle2
                  className="w-4 h-4 text-[#5F6E00] dark:text-[#E5F73B] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              )}
              <p className="font-medium leading-relaxed">{activeTakeaway}</p>
            </div>
          </>
        )}
      </section>
    );
  }
);

EfficiencyAnalyticsCard.displayName = 'EfficiencyAnalyticsCard';
