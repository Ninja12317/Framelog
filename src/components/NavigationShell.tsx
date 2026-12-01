import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Flame,
  Home,
  Moon,
  Plus,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import type { MonthlySummary, NavTab, ThemeMode } from '../types/workLog';
import { formatHeroDuration } from '../utils/metrics';
import { BrandLogo } from './BrandLogo';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface NavigationShellProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  monthlySummary: MonthlySummary;
  monthLabel: string;
  displayName: string;
  photoURL?: string;
  theme: ThemeMode;
  dailyStreak: number;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onToggleTheme: () => void;
  onOpenProfile: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  mobileIcon: React.FC<{ className?: string }>;
  desktopIcon: React.FC<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', mobileIcon: Home, desktopIcon: Home },
  { id: 'log', label: 'Log Work', mobileIcon: Plus, desktopIcon: Plus },
  { id: 'history', label: 'History', mobileIcon: Clock, desktopIcon: Clock },
  { id: 'insights', label: 'Insights', mobileIcon: Flame, desktopIcon: BarChart3 },
];

export const PWAInstallAction: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (compact && (isInstalled || (!isInstallable && !isIOS))) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (isInstallable) {
            void install();
          } else {
            setShowGuide(true);
          }
        }}
        className={`w-full flex items-center justify-center gap-2 rounded-full border border-zinc-200 dark:border-white/10 bg-[#F4F4F6] dark:bg-[#1D1D23] hover:border-zinc-400 dark:hover:border-[#E5F73B]/60 text-zinc-900 dark:text-zinc-100 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          compact ? 'px-3.5 py-2 text-xs' : 'h-11 px-4 text-xs'
        }`}
      >
        <Download className="w-4 h-4 shrink-0 text-[#5C6600] dark:text-[#E5F73B]" aria-hidden="true" />
        <span>
          {isInstalled
            ? 'App Installed (Standalone)'
            : isIOS
            ? 'Install PWA on iOS'
            : 'Install FrameLog PWA'}
        </span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div className="w-full max-w-sm fl-card bg-white dark:bg-[#141418] p-6 relative animate-panel-enter">
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              aria-label="Close installation guide"
              className="absolute top-4 right-4 w-9 h-9 rounded-full fl-nested flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <h3 id="pwa-install-title" className="text-lg font-extrabold text-zinc-950 dark:text-white">
              {isInstalled
                ? 'FrameLog is Installed'
                : isIOS
                ? 'Install FrameLog on iOS'
                : 'Install FrameLog PWA'}
            </h3>
            {isInstalled ? (
              <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                FrameLog is already running in full-screen standalone mode on this device.
              </p>
            ) : isIOS ? (
              <ol className="mt-3 space-y-2 text-sm text-zinc-600 dark:text-zinc-300 list-decimal list-inside">
                <li>Tap the <strong>Share</strong> icon in your Safari toolbar.</li>
                <li>Scroll down and choose <strong>Add to Home Screen</strong>.</li>
              </ol>
            ) : (
              <ol className="mt-3 space-y-2 text-sm text-zinc-600 dark:text-zinc-300 list-decimal list-inside">
                <li>Open your browser menu (<strong>⋮</strong>) or address bar install button.</li>
                <li>Tap <strong>Install App</strong> or <strong>Add to Home Screen</strong>.</li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full h-11 rounded-full bg-[#E5F73B] text-[#09090B] font-bold text-sm hover:bg-[#D8EB2B] transition-colors cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const NavigationShell: React.FC<NavigationShellProps> = ({
  activeTab,
  onSelectTab,
  monthlySummary,
  monthLabel,
  displayName,
  photoURL,
  theme,
  dailyStreak,
  onPrevMonth,
  onNextMonth,
  onToggleTheme,
  onOpenProfile,
  children,
}) => {
  const isOnline = useOnlineStatus();
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [photoURL]);

  const heroDur = formatHeroDuration(monthlySummary.totalSeconds);
  const progressClamped = Math.min(100, monthlySummary.goalPercent);

  const initials = useMemo(() => {
    const parts = displayName.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'CR';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }, [displayName]);

  const showAvatarImage = Boolean(photoURL && !avatarFailed);

  return (
    <div className="min-h-dvh ambient-canvas flex">
      {/* Desktop Left Sidebar Rail (lg+) */}
      <aside
        aria-label="Primary navigation"
        className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:fixed lg:inset-y-0 lg:left-0 z-30 bg-white/95 dark:bg-[#0D0D10]/95 border-r border-zinc-200/90 dark:border-white/[0.07] px-5 py-6 justify-between"
      >
        <div>
          <div className="px-1 mb-8">
            <BrandLogo variant="full" size="md" />
          </div>

          <nav className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.desktopIcon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full h-12 px-4 rounded-full flex items-center gap-3 text-sm transition-all duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5F73B] ${
                    isActive
                      ? 'bg-[#E5F73B] text-[#09090B] font-semibold shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.05] hover:text-zinc-950 dark:hover:text-white font-medium'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Monthly Total Duration Widget */}
        <div className="space-y-3">
          <PWAInstallAction compact />
          <div className="rounded-[22px] p-4 bg-[#111114] dark:bg-[#17171C] text-white border border-zinc-800/80 dark:border-white/[0.08]">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>{monthLabel}</span>
              <span className="font-mono font-semibold text-[#E5F73B] tabular-nums">
                {monthlySummary.goalPercent}%
              </span>
            </div>
            <div className="mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums">
              {heroDur.main}
              <span className="text-sm font-medium text-zinc-500">{heroDur.seconds}</span>
            </div>
            <p className="text-xs text-zinc-400 mt-1 tabular-nums">
              {monthlySummary.episodeCount}{' '}
              {monthlySummary.episodeCount === 1 ? 'episode' : 'episodes'} ·{' '}
              {monthlySummary.completedHours}h / {monthlySummary.goalHours}h
            </p>
            <div className="mt-3 h-2 w-full rounded-full hatched-track overflow-hidden bg-white/[0.04]">
              <div
                className="h-full rounded-full bg-[#E5F73B] transition-all duration-300"
                style={{
                  width: `${
                    monthlySummary.totalSeconds > 0 ? Math.max(3, progressClamped) : 0
                  }%`,
                }}
              />
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area with Persistent Global Top Bar */}
      <div className="flex-1 lg:pl-64 min-w-0 flex flex-col">
        <div className="w-full max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-28 lg:pb-12 flex-1 flex flex-col">
          {/* Global Top Bar (All Pages) */}
          <header className="flex items-center justify-between gap-3 mb-6">
            {/* Left: Mobile Brand Icon + Month switcher pill */}
            <div className="flex items-center gap-2 min-w-0">
              <div className="lg:hidden shrink-0">
                <BrandLogo variant="iconOnly" size="sm" />
              </div>

              <div
                className="inline-flex items-center h-10 sm:h-11 rounded-full bg-white dark:bg-[#151519] border border-zinc-200/90 dark:border-white/[0.08] px-1 sm:px-1.5 shadow-xs"
                role="group"
                aria-label="Month selector"
              >
                <button
                  type="button"
                  onClick={onPrevMonth}
                  aria-label="Previous month"
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.07] hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2 sm:px-3 font-mono text-xs sm:text-[13px] font-semibold text-zinc-950 dark:text-white whitespace-nowrap tabular-nums">
                  {monthLabel}
                </span>
                <button
                  type="button"
                  onClick={onNextMonth}
                  aria-label="Next month"
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.07] hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Right: Streak Badge, Theme Toggle, Profile Avatar */}
            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              <div
                aria-label={`Daily streak: ${dailyStreak} days`}
                className="h-11 px-3.5 rounded-full bg-white dark:bg-[#151519] border border-zinc-200/90 dark:border-white/[0.08] inline-flex items-center gap-1.5 font-mono text-xs sm:text-sm font-bold text-zinc-950 dark:text-white tabular-nums"
              >
                <Flame className="w-4 h-4 text-amber-500 dark:text-[#E5F73B]" aria-hidden="true" />
                <span>{dailyStreak}d</span>
              </div>

              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                className="w-11 h-11 rounded-full bg-white dark:bg-[#151519] border border-zinc-200/90 dark:border-white/[0.08] flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:border-zinc-400 dark:hover:border-[#E5F73B]/50 transition-colors cursor-pointer"
              >
                {theme === 'dark' ? (
                  <Sun className="w-[18px] h-[18px]" aria-hidden="true" />
                ) : (
                  <Moon className="w-[18px] h-[18px]" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={onOpenProfile}
                aria-label="Open creator profile and settings"
                className="w-11 h-11 rounded-full p-0.5 ring-2 ring-[#E5F73B] bg-[#111114] dark:bg-[#1D1D23] text-white font-bold text-xs flex items-center justify-center hover:scale-105 transition-transform cursor-pointer overflow-hidden"
              >
                {showAvatarImage ? (
                  <img
                    src={photoURL}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <span>{initials}</span>
                )}
              </button>
            </div>
          </header>

          <main key={activeTab} className="flex-1 animate-panel-enter">
            {children}
          </main>
        </div>
      </div>

      {/* Offline Connectivity Banner */}
      {!isOnline && (
        <div
          role="status"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-full bg-[#141417] text-white border border-[#E5F73B]/40 px-4 py-2 text-xs font-medium shadow-xl"
        >
          <WifiOff className="w-3.5 h-3.5 text-[#E5F73B]" aria-hidden="true" />
          <span>You are currently offline</span>
        </div>
      )}

      {/* Mobile Floating Bottom Capsule Dock (< lg) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-5 left-1/2 -translate-x-1/2 z-40 rounded-full p-2 bg-[#141417]/90 backdrop-blur-md border border-white/10 shadow-2xl flex items-center gap-2.5"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.mobileIcon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5F73B] ${
                isActive
                  ? 'bg-[#E5F73B] text-[#09090B] scale-105 shadow-md'
                  : 'bg-[#222228] text-zinc-400 hover:text-white'
              }`}
            >
              <Icon className="w-5 h-5 stroke-[2.2]" aria-hidden="true" />
            </button>
          );
        })}
      </nav>
    </div>
  );
};
