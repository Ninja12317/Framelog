import React, { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import type {
  AchievementBadge,
  AchievementCategory,
  AchievementsSummary,
} from '../utils/achievements';
import { BottomSheet } from './BottomSheet';
import { BadgeEmblem } from './BadgeEmblem';
import { BadgeInspectSheet } from './BadgeInspectSheet';

const CATEGORY_META: Array<{
  id: AchievementCategory;
  label: string;
  resetHint: string;
}> = [
  { id: 'daily', label: 'Daily', resetHint: 'Resets 12 AM IST' },
  { id: 'weekly', label: 'Weekly', resetHint: 'ISO Week Mon–Sun' },
  { id: 'monthly', label: 'Monthly', resetHint: 'Resets 1st IST' },
  { id: 'all_time', label: 'Consistency & Quality', resetHint: 'All-Time & Weekly' },
];

interface AchievementsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  summary: AchievementsSummary;
}

export const AchievementsSheet: React.FC<AchievementsSheetProps> = ({
  isOpen,
  onClose,
  summary,
}) => {
  const [inspectedBadgeId, setInspectedBadgeId] = useState<AchievementBadge['id'] | null>(
    null
  );

  useEffect(() => {
    if (!isOpen) {
      setInspectedBadgeId(null);
    }
  }, [isOpen]);

  const inspectedBadge = inspectedBadgeId
    ? summary.badges.find((b) => b.id === inspectedBadgeId) ?? null
    : null;

  return (
    <>
      <BottomSheet
        isOpen={isOpen}
        onClose={onClose}
        disableEscapeClose={Boolean(inspectedBadge)}
        title="Achievements & Milestones"
        subtitle={`${summary.unlockedCount} / ${summary.totalCount} unlocked · Tap any medallion to inspect`}
        maxWidthClass="md:max-w-2xl"
        testId="achievements-sheet"
      >
        <div className="space-y-5">
          {/* Overall Next Milestone Progress Banner */}
          <div className="rounded-[22px] fl-nested p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] uppercase tracking-wider font-bold text-zinc-500 dark:text-zinc-400">
                {summary.nextMilestone.allUnlocked ? 'Studio Status' : 'Next Milestone'}
              </span>
              <span className="font-mono text-xs font-bold text-[#5F6E00] dark:text-[#E5F73B] tabular-nums">
                {summary.nextMilestone.progressPercent}%
              </span>
            </div>
            <p className="text-xs sm:text-sm font-bold text-zinc-950 dark:text-white leading-snug">
              {summary.nextMilestone.headline}
            </p>
            <div className="h-2.5 w-full rounded-full hatched-track bg-zinc-200/70 dark:bg-white/[0.05] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#6D7A00] dark:bg-[#E5F73B] transition-all duration-300"
                style={{
                  width: `${
                    summary.nextMilestone.progressPercent > 0
                      ? Math.max(4, summary.nextMilestone.progressPercent)
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>

          {/* Grouped Sections: Daily, Weekly, Monthly, Consistency & Quality */}
          {CATEGORY_META.map((cat) => {
            const items = summary.grouped[cat.id];
            const unlockedInCat = items.filter((b) => b.unlocked).length;

            return (
              <section key={cat.id} className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <h3 className="text-[11px] uppercase tracking-wider font-bold text-zinc-500 dark:text-zinc-400">
                      {cat.label}
                    </h3>
                    <span className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500 truncate">
                      · {cat.resetHint}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">
                    {unlockedInCat} / {items.length}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {items.map((badge) => (
                    <button
                      key={badge.id}
                      type="button"
                      data-badge-id={badge.id}
                      data-unlocked={badge.unlocked ? 'true' : 'false'}
                      data-times-earned={badge.timesEarned}
                      onClick={() => setInspectedBadgeId(badge.id)}
                      className={`text-left rounded-[20px] p-3.5 border transition-colors flex flex-col justify-between gap-3 cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E5F73B] ${
                        badge.unlocked
                          ? 'bg-[#F6FAD2]/90 dark:bg-[#1A1C15] border-[#7D8C00]/35 dark:border-[#E5F73B]/40 hover:border-[#5F6E00] dark:hover:border-[#E5F73B]/75'
                          : 'bg-zinc-50 dark:bg-[#17181E] border-zinc-200/85 dark:border-white/[0.08] hover:border-zinc-300 dark:hover:border-white/20'
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <BadgeEmblem
                            badgeId={badge.id}
                            unlocked={badge.unlocked}
                            progressPercent={badge.progressPercent}
                            size={54}
                            animateOnMount={isOpen}
                          />

                          <div className="flex flex-col items-end gap-1 shrink-0">
                            {badge.unlocked ? (
                              <span className="px-2 py-0.5 rounded-full bg-[#111114] dark:bg-[#E5F73B] text-[#E5F73B] dark:text-[#09090B] font-mono text-[10px] font-bold uppercase tracking-wider">
                                Unlocked
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-200/80 dark:bg-white/[0.06] text-zinc-500 dark:text-zinc-400 font-mono text-[10px] font-semibold">
                                <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                                Locked
                              </span>
                            )}

                            {badge.timesEarned > 0 && (
                              <span
                                data-testid={`badge-count-${badge.id}`}
                                className="px-1.5 py-0.5 rounded-full bg-[#E5F73B]/20 dark:bg-[#E5F73B]/14 border border-[#7D8C00]/30 dark:border-[#E5F73B]/35 text-[#4E5A00] dark:text-[#E5F73B] font-mono text-[10px] font-extrabold tabular-nums"
                              >
                                ×{badge.timesEarned}
                              </span>
                            )}
                          </div>
                        </div>

                        <div>
                          <h4 className="text-xs font-extrabold text-zinc-950 dark:text-white leading-snug">
                            {badge.title}
                          </h4>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 leading-snug">
                            {badge.description}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-1.5 w-full">
                        <div className="flex items-center justify-between gap-2 font-mono text-[10px] tabular-nums">
                          <span
                            className={
                              badge.unlocked
                                ? 'font-bold text-[#5C6600] dark:text-[#E5F73B]'
                                : 'font-semibold text-zinc-500 dark:text-zinc-400'
                            }
                          >
                            {badge.progressLabel}
                          </span>
                          <span className="text-zinc-500 dark:text-zinc-400">
                            {badge.progressPercent}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-zinc-200/80 dark:bg-white/[0.07] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              badge.unlocked
                                ? 'bg-[#6D7A00] dark:bg-[#E5F73B]'
                                : 'bg-zinc-400 dark:bg-[#E5F73B]/65'
                            }`}
                            style={{
                              width: `${
                                badge.progressPercent > 0 ? Math.max(5, badge.progressPercent) : 0
                              }%`,
                            }}
                          />
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </BottomSheet>

      <BadgeInspectSheet
        badge={inspectedBadge}
        onClose={() => setInspectedBadgeId(null)}
      />
    </>
  );
};
