import React from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Crown,
  Flame,
  Lock,
  Rocket,
  Shield,
  Sparkles,
  Star,
  Trophy,
  Zap,
} from 'lucide-react';
import type {
  AchievementBadge,
  AchievementCategory,
  AchievementsSummary,
} from '../utils/achievements';
import { BottomSheet } from './BottomSheet';

export function renderAchievementIcon(
  iconKey: AchievementBadge['iconKey'],
  className = 'w-4 h-4'
): React.ReactNode {
  switch (iconKey) {
    case 'flame':
      return <Flame className={className} aria-hidden="true" />;
    case 'zap':
      return <Zap className={className} aria-hidden="true" />;
    case 'trophy':
      return <Trophy className={className} aria-hidden="true" />;
    case 'calendar':
      return <Calendar className={className} aria-hidden="true" />;
    case 'clock':
      return <Clock className={className} aria-hidden="true" />;
    case 'award':
      return <Award className={className} aria-hidden="true" />;
    case 'crown':
      return <Crown className={className} aria-hidden="true" />;
    case 'star':
      return <Star className={className} aria-hidden="true" />;
    case 'shield':
      return <Shield className={className} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'rocket':
      return <Rocket className={className} aria-hidden="true" />;
    case 'check':
      return <CheckCircle2 className={className} aria-hidden="true" />;
    default:
      return <Award className={className} aria-hidden="true" />;
  }
}

const CATEGORY_META: Array<{ id: AchievementCategory; label: string }> = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'all_time', label: 'All-Time' },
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
  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Achievements & Milestones"
      subtitle={`${summary.unlockedCount} / ${summary.totalCount} unlocked · ${summary.creatorTier}`}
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

        {/* Grouped Sections: Daily, Weekly, Monthly, All-Time */}
        {CATEGORY_META.map((cat) => {
          const items = summary.grouped[cat.id];
          const unlockedInCat = items.filter((b) => b.unlocked).length;

          return (
            <section key={cat.id} className="space-y-2.5">
              <div className="flex items-center justify-between px-0.5">
                <h3 className="text-[11px] uppercase tracking-wider font-bold text-zinc-500 dark:text-zinc-400">
                  {cat.label}
                </h3>
                <span className="font-mono text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {unlockedInCat} / {items.length}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {items.map((badge) => (
                  <div
                    key={badge.id}
                    data-badge-id={badge.id}
                    data-unlocked={badge.unlocked ? 'true' : 'false'}
                    className={`rounded-[20px] p-3.5 border transition-colors flex flex-col justify-between gap-3 ${
                      badge.unlocked
                        ? 'bg-[#F6FAD2] dark:bg-[#1D2014] border-[#7D8C00]/35 dark:border-[#E5F73B]/45'
                        : 'bg-zinc-50 dark:bg-[#1A1A20] border-zinc-200/80 dark:border-white/[0.08]'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${
                            badge.unlocked
                              ? 'bg-[#111114] dark:bg-[#E5F73B] text-[#E5F73B] dark:text-[#09090B]'
                              : 'bg-zinc-200/80 dark:bg-white/[0.06] text-zinc-500 dark:text-zinc-400'
                          }`}
                        >
                          {renderAchievementIcon(badge.iconKey, 'w-4 h-4')}
                        </span>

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

                    <div className="space-y-1.5">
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
                              : 'bg-zinc-400 dark:bg-zinc-500'
                          }`}
                          style={{
                            width: `${
                              badge.progressPercent > 0 ? Math.max(5, badge.progressPercent) : 0
                            }%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </BottomSheet>
  );
};
