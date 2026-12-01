import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  Check,
  CheckCircle2,
  FolderKanban,
  Loader2,
  MessageSquareText,
  ShieldCheck,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { SparkAccent } from './BrandIcons';

interface TeamsComingSoonPageProps {
  isWaitlisted: boolean;
  onJoinWaitlist: () => Promise<void>;
}

const CAPABILITIES = [
  {
    icon: FolderKanban,
    title: 'Shared Show Workspaces',
    description:
      'Group multi-episode series across KukuFM, Story TV & Pocket FM so AI artists, editors, and producers track one unified live timeline.',
  },
  {
    icon: MessageSquareText,
    title: 'Live Review & Revision Threads',
    description:
      'Attach frame-accurate revision requests directly to individual episodes with clear approval states instead of scattered WhatsApp chats.',
  },
  {
    icon: BarChart3,
    title: 'Combined Team Monthly Rollups',
    description:
      'Aggregate total studio hours, episode velocity, and per-creator contributions into 1-click executive PDF and Excel reports.',
  },
  {
    icon: ShieldCheck,
    title: 'Role-Based Permissions',
    description:
      'Assign granular access for Studio Directors, AI Video Artists, Sound Editors, and External Clients with audit-ready sign-offs.',
  },
];

export const TeamsComingSoonPage: React.FC<TeamsComingSoonPageProps> = React.memo(
  ({ isWaitlisted, onJoinWaitlist }) => {
    const [joining, setJoining] = useState(false);

    const handleJoin = async () => {
      if (isWaitlisted || joining) return;
      setJoining(true);
      try {
        await onJoinWaitlist();
      } finally {
        setJoining(false);
      }
    };

    return (
      <div className="space-y-6 pb-4">
        {/* 1. HEADER */}
        <header className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-900 text-white dark:bg-[#1A1A21] border border-zinc-800 dark:border-white/[0.1] text-[11px] font-mono font-bold tracking-wider uppercase">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#E5F73B] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#E5F73B]" />
            </span>
            <span className="text-zinc-200">In Development</span>
            <span className="text-zinc-500" aria-hidden="true">
              •
            </span>
            <span className="text-[#E5F73B]">Coming Soon</span>
          </div>

          <div className="min-w-0">
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-tight text-zinc-950 dark:text-white">
              Studio Teams &amp;{' '}
              <span className="relative inline-block text-zinc-950 dark:text-[#E5F73B]">
                <SparkAccent className="w-6 h-5 absolute -top-4 -right-5 pointer-events-none" />
                <span className="dark:text-[#E5F73B] underline decoration-[#E5F73B] decoration-4 underline-offset-4 dark:no-underline">
                  Collaboration
                </span>
              </span>
            </h1>
            <p className="mt-2 text-sm sm:text-[15px] text-zinc-600 dark:text-zinc-400 max-w-2xl leading-relaxed">
              Multi-creator episodic production rooms built for AI video teams delivering daily shows for KukuFM, Story TV, and Pocket FM.
            </p>
          </div>
        </header>

        {/* 2. HERO ANIMATED ORBITAL COLLABORATION VISUAL */}
        <section
          aria-label="Collaboration orbital preview"
          className="card-shimmer-sweep rounded-[28px] overflow-hidden relative bg-[#121216] text-white border border-zinc-800/90 dark:border-white/[0.09] shadow-[0_18px_46px_rgba(0,0,0,0.28)] dark:shadow-[0_22px_54px_rgba(0,0,0,0.52)] px-4 sm:px-8 py-9 sm:py-12"
        >
          {/* Ambient radial volt glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 48%, rgba(229, 247, 59, 0.14), rgba(18, 18, 22, 0.25) 44%, transparent 72%)',
            }}
          />

          {/* Orbital stage */}
          <div className="relative z-10 flex flex-col items-center justify-center min-h-[270px] sm:min-h-[320px]">
            {/* 3 Slowly Counter-Rotating Concentric Hairline Orbital Rings */}
            <div
              aria-hidden="true"
              className="pointer-events-none select-none absolute inset-0 flex items-center justify-center"
            >
              <div className="w-[260px] h-[260px] sm:w-[340px] sm:h-[340px] rounded-full border border-white/[0.07] animate-orbit-46 relative">
                <span className="w-2 h-2 rounded-full bg-[#E5F73B] shadow-[0_0_12px_#E5F73B] absolute top-6 right-10" />
                <span className="w-1.5 h-1.5 rounded-full bg-white/45 absolute bottom-10 left-6" />
              </div>
              <div className="w-[196px] h-[196px] sm:w-[248px] sm:h-[248px] rounded-full border border-dashed border-[#E5F73B]/25 animate-orbit-34 absolute">
                <span className="w-2 h-2 rounded-full bg-[#E5F73B] shadow-[0_0_10px_#E5F73B] absolute -top-1 left-1/2 -translate-x-1/2" />
              </div>
              <div className="w-[132px] h-[132px] sm:w-[162px] sm:h-[162px] rounded-full border border-white/[0.1] animate-orbit-22 absolute">
                <span className="w-1.5 h-1.5 rounded-full bg-[#E5F73B] absolute bottom-3 right-3" />
              </div>
            </div>

            {/* Centerpiece Brand Icon */}
            <div className="relative z-20 p-2 rounded-[26px] bg-[#0B0B0E]/90 border border-white/[0.12] shadow-[0_0_40px_rgba(229,247,59,0.16)]">
              <BrandLogo variant="iconOnly" size="lg" />
            </div>

            {/* Desktop & Tablet Positioned Floating Role Badges */}
            <div className="hidden sm:block pointer-events-none select-none">
              <div className="animate-float absolute top-4 left-4 lg:left-12 px-3.5 py-2 rounded-full bg-[#1B1B22]/95 border border-white/[0.12] shadow-xl inline-flex items-center gap-2 text-xs font-semibold">
                <span className="w-2 h-2 rounded-full bg-[#E5F73B] shadow-[0_0_8px_#E5F73B]" />
                <span className="text-white">Director</span>
                <span className="text-zinc-500">•</span>
                <span className="text-[#E5F73B] font-mono">Approved ✓</span>
              </div>

              <div className="animate-float-delayed absolute top-5 right-4 lg:right-12 px-3.5 py-2 rounded-full bg-[#1B1B22]/95 border border-white/[0.12] shadow-xl inline-flex items-center gap-2 text-xs font-semibold">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span className="text-white">AI Artist</span>
                <span className="text-zinc-500">•</span>
                <span className="text-zinc-300 font-mono">Ep 14 Uploaded</span>
              </div>

              <div className="animate-float-slow absolute bottom-4 left-4 lg:left-14 px-3.5 py-2 rounded-full bg-[#1B1B22]/95 border border-white/[0.12] shadow-xl inline-flex items-center gap-2 text-xs font-semibold">
                <span className="w-2 h-2 rounded-full bg-[#E5F73B]" />
                <span className="text-white">Editor</span>
                <span className="text-zinc-500">•</span>
                <span className="text-zinc-200 font-mono tabular-nums">04:35 Locked</span>
              </div>

              <div className="animate-float absolute bottom-5 right-4 lg:right-14 px-3.5 py-2 rounded-full bg-[#1B1B22]/95 border border-white/[0.12] shadow-xl inline-flex items-center gap-2 text-xs font-semibold">
                <span className="w-2 h-2 rounded-full bg-zinc-300" />
                <span className="text-white">Client</span>
                <span className="text-zinc-500">•</span>
                <span className="text-zinc-300 font-mono">0 Revisions</span>
              </div>
            </div>

            {/* Mobile Compact 2x2 Floating Role Badges (Fits 360px cleanly with zero overlap) */}
            <div className="sm:hidden relative z-20 mt-8 grid grid-cols-2 gap-2 w-full">
              <div className="animate-float px-2.5 py-2 rounded-2xl bg-[#1B1B22]/95 border border-white/[0.11] text-[11px] font-semibold flex items-center gap-1.5 min-w-0">
                <span className="w-1.5 h-1.5 rounded-full bg-[#E5F73B] shrink-0" />
                <span className="truncate text-zinc-200">
                  Director • <span className="text-[#E5F73B]">Approved ✓</span>
                </span>
              </div>
              <div className="animate-float-delayed px-2.5 py-2 rounded-2xl bg-[#1B1B22]/95 border border-white/[0.11] text-[11px] font-semibold flex items-center gap-1.5 min-w-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                <span className="truncate text-zinc-200">AI Artist • Ep 14</span>
              </div>
              <div className="animate-float-slow px-2.5 py-2 rounded-2xl bg-[#1B1B22]/95 border border-white/[0.11] text-[11px] font-semibold flex items-center gap-1.5 min-w-0">
                <span className="w-1.5 h-1.5 rounded-full bg-[#E5F73B] shrink-0" />
                <span className="truncate text-zinc-200 font-mono">Editor • 04:35</span>
              </div>
              <div className="animate-float px-2.5 py-2 rounded-2xl bg-[#1B1B22]/95 border border-white/[0.11] text-[11px] font-semibold flex items-center gap-1.5 min-w-0">
                <span className="w-1.5 h-1.5 rounded-full bg-zinc-300 shrink-0" />
                <span className="truncate text-zinc-200">Client • 0 Rev</span>
              </div>
            </div>
          </div>
        </section>

        {/* 3. UPCOMING CAPABILITIES BENTO GRID (4 CARDS) */}
        <section aria-label="Upcoming team capabilities" className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <div
                key={cap.title}
                className="fl-card fl-card-interactive p-5 sm:p-6 flex items-start gap-4 min-w-0"
              >
                <div className="w-11 h-11 rounded-2xl bg-[#111114] dark:bg-[#E5F73B]/14 text-[#E5F73B] flex items-center justify-center shrink-0 border border-zinc-800 dark:border-[#E5F73B]/20">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-zinc-950 dark:text-white tracking-tight">
                    {cap.title}
                  </h2>
                  <p className="mt-1.5 text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {cap.description}
                  </p>
                </div>
              </div>
            );
          })}
        </section>

        {/* 4. INTERACTIVE "JOIN EARLY ACCESS" CTA CARD */}
        <section
          aria-label="Early access waitlist"
          className="fl-card p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5"
        >
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-zinc-950 dark:text-white">
              Get priority access for your studio
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 max-w-lg">
              Reserve your spot for shared workspaces, team rollups, and client review rooms as soon as Teams opens.
            </p>
          </div>

          <div className="shrink-0 w-full sm:w-auto">
            {isWaitlisted ? (
              <div
                role="status"
                data-testid="teams-waitlist-confirmed"
                className="w-full sm:w-auto h-14 px-6 rounded-full bg-[#111114] dark:bg-[#191920] border border-[#E5F73B]/45 inline-flex items-center justify-center gap-2.5 shadow-md animate-panel-enter"
              >
                <CheckCircle2 className="w-5 h-5 text-[#E5F73B] shrink-0" aria-hidden="true" />
                <span className="text-sm font-bold text-[#E5F73B] whitespace-nowrap">
                  You&apos;re on the Early Access list ✓
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void handleJoin()}
                disabled={joining}
                data-testid="teams-join-waitlist-btn"
                className="btn-volt-sheen group w-full sm:w-auto h-14 pl-6 pr-2 rounded-full bg-[#111114] dark:bg-[#1C1C23] hover:bg-[#1A1A20] dark:hover:bg-[#24242E] text-white border border-zinc-900/15 dark:border-white/12 hover:border-[#E5F73B]/45 hover:shadow-[0_0_24px_rgba(229,247,59,0.2)] active:scale-[0.98] flex items-center justify-between sm:justify-center gap-4 shadow-lg transition-all duration-150 cursor-pointer disabled:opacity-60"
              >
                <span className="text-[15px] font-bold tracking-tight whitespace-nowrap">
                  {joining ? 'Saving spot...' : 'Join Early Access'}
                </span>
                <span className="w-10 h-10 rounded-full bg-[#E5F73B] group-hover:bg-[#D8EB2B] text-[#09090B] flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105">
                  {joining ? (
                    <Loader2 className="w-4 h-4 animate-spin stroke-[2.5]" aria-hidden="true" />
                  ) : isWaitlisted ? (
                    <Check className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
                  ) : (
                    <Bell className="w-4 h-4 stroke-[2.4]" aria-hidden="true" />
                  )}
                </span>
              </button>
            )}
          </div>
        </section>

        {/* 5. SUBTLE CREDITS CAPTION */}
        <p className="pt-2 text-center text-xs text-zinc-500 dark:text-zinc-500 flex items-center justify-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[#E5F73B] inline-block" aria-hidden="true" />
          <span>Built by Nihal Pawar</span>
        </p>
      </div>
    );
  }
);

TeamsComingSoonPage.displayName = 'TeamsComingSoonPage';
