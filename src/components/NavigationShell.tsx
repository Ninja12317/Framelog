import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Flame,
  Home,
  Moon,
  PlusCircle,
  Sun,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import type { MonthlySummary, NavTab, ThemeMode } from '../types/workLog';
import { formatHeroDuration } from '../utils/metrics';
import { TAB_ORDER } from '../utils/swipeLogic';
import { computeDockPillTransform } from '../utils/motionPhysics';
import { BrandLogo } from './BrandLogo';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useSwipeTabs } from '../hooks/useSwipeTabs';
import { useMotionPreference } from '../hooks/useMotionPreference';

interface NavigationShellProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  monthlySummary: MonthlySummary;
  monthLabel: string;
  displayName: string;
  photoURL?: string;
  theme: ThemeMode;
  dailyStreak: number;
  swipeDisabled?: boolean;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onToggleTheme: () => void;
  onOpenProfile: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  compactLabel: string;
  mobileIcon: React.FC<{ className?: string }>;
  desktopIcon: React.FC<{ className?: string }>;
  isSoon?: boolean;
}> = [
  { id: 'dashboard', label: 'Dashboard', compactLabel: 'Home', mobileIcon: Home, desktopIcon: Home },
  { id: 'log', label: 'Log Work', compactLabel: 'Log', mobileIcon: PlusCircle, desktopIcon: PlusCircle },
  { id: 'history', label: 'History', compactLabel: 'History', mobileIcon: Clock, desktopIcon: Clock },
  { id: 'insights', label: 'Insights', compactLabel: 'Insights', mobileIcon: Flame, desktopIcon: BarChart3 },
  { id: 'teams', label: 'Teams', compactLabel: 'Teams', mobileIcon: Users, desktopIcon: Users, isSoon: true },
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
  swipeDisabled = false,
  onPrevMonth,
  onNextMonth,
  onToggleTheme,
  onOpenProfile,
  children,
}) => {
  const isOnline = useOnlineStatus();
  const { isReducedMotion } = useMotionPreference();
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [transitionDir, setTransitionDir] = useState<'none' | 'left' | 'right'>('none');
  const prevTabRef = useRef<NavTab>(activeTab);
  const dockPillRef = useRef<HTMLDivElement | null>(null);
  const activeTabIndex = Math.max(0, TAB_ORDER.indexOf(activeTab));
  const activeTabIndexRef = useRef<number>(activeTabIndex);
  const reducedMotionRef = useRef<boolean>(isReducedMotion);

  activeTabIndexRef.current = activeTabIndex;
  reducedMotionRef.current = isReducedMotion;

  useEffect(() => {
    setAvatarFailed(false);
  }, [photoURL]);

  // Track tab direction for smooth directional transitions when navigating via tap or swipe
  useEffect(() => {
    if (prevTabRef.current !== activeTab) {
      const prevIdx = TAB_ORDER.indexOf(prevTabRef.current);
      const nextIdx = TAB_ORDER.indexOf(activeTab);
      setTransitionDir(nextIdx > prevIdx ? 'left' : 'right');
      prevTabRef.current = activeTab;
    }
  }, [activeTab]);

  // Glide or snap dock indicator pill whenever active tab or motion preference changes
  useEffect(() => {
    const pill = dockPillRef.current;
    if (!pill) return;
    const { transform } = computeDockPillTransform(
      activeTabIndex,
      NAV_ITEMS.length,
      0,
      isReducedMotion
    );
    pill.style.transition = isReducedMotion
      ? 'none'
      : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)';
    pill.style.transform = transform;
  }, [activeTabIndex, isReducedMotion]);

  const handleDragProgress = useCallback((progress: number, isDragging: boolean) => {
    const pill = dockPillRef.current;
    if (!pill) return;
    const reduced = reducedMotionRef.current;
    const { transform } = computeDockPillTransform(
      activeTabIndexRef.current,
      NAV_ITEMS.length,
      isDragging ? progress : 0,
      reduced
    );
    pill.style.transition =
      isDragging || reduced ? 'none' : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)';
    pill.style.transform = transform;
  }, []);

  const handleSwipeCommit = useCallback(
    (nextTab: NavTab, dir: 'left' | 'right') => {
      setTransitionDir(dir);
      onSelectTab(nextTab);
    },
    [onSelectTab]
  );

  const swipeContainerRef = useSwipeTabs({
    activeTab,
    disabled: swipeDisabled,
    reducedMotion: isReducedMotion,
    onSwipeCommit: handleSwipeCommit,
    onDragProgress: handleDragProgress,
  });

  const heroDur = formatHeroDuration(monthlySummary.totalSeconds);
  const progressClamped = Math.min(100, monthlySummary.goalPercent);

  const initials = useMemo(() => {
    const parts = displayName.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'CR';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }, [displayName]);

  const showAvatarImage = Boolean(photoURL && !avatarFailed);

  const enterAnimClass = isReducedMotion
    ? ''
    : transitionDir === 'left'
    ? 'animate-tab-from-right'
    : transitionDir === 'right'
    ? 'animate-tab-from-left'
    : 'animate-panel-enter';

  return (
    <div className="min-h-dvh ambient-canvas flex overflow-x-clip">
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
                  className={`w-full h-12 px-4 rounded-full flex items-center justify-between gap-2 text-sm transition-all duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5F73B] ${
                    isActive
                      ? 'bg-[#E5F73B] text-[#09090B] font-semibold shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.05] hover:text-zinc-950 dark:hover:text-white font-medium'
                  }`}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.isSoon && (
                    <span
                      className={`text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0 ${
                        isActive
                          ? 'bg-[#09090B]/15 text-[#09090B]'
                          : 'bg-[#E5F73B]/15 text-[#5C6600] dark:text-[#E5F73B]'
                      }`}
                    >
                      SOON
                    </span>
                  )}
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
      <div className="flex-1 lg:pl-64 min-w-0 flex flex-col overflow-x-clip">
        <div className="w-full max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-28 lg:pb-10 flex-1 flex flex-col min-w-0">
          {/* Global Top Bar (All Pages) */}
          <header className="flex items-center justify-between gap-2 sm:gap-3 mb-6 min-w-0">
            {/* Left: Mobile Brand Icon + Month switcher pill */}
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <div className="lg:hidden shrink-0">
                <BrandLogo variant="iconOnly" size="sm" />
              </div>

              <div
                className="inline-flex items-center h-10 sm:h-11 rounded-full bg-white dark:bg-[#151519] border border-zinc-200/90 dark:border-white/[0.08] px-1 sm:px-1.5 shadow-xs min-w-0"
                role="group"
                aria-label="Month selector"
              >
                <button
                  type="button"
                  onClick={onPrevMonth}
                  aria-label="Previous month"
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.07] hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer shrink-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-1.5 sm:px-3 font-mono text-[11px] sm:text-[13px] font-semibold text-zinc-950 dark:text-white whitespace-nowrap tabular-nums">
                  {monthLabel}
                </span>
                <button
                  type="button"
                  onClick={onNextMonth}
                  aria-label="Next month"
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.07] hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer shrink-0"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Right: Streak Badge, Theme Toggle, Profile Avatar */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <div
                aria-label={`Daily streak: ${dailyStreak} days`}
                className="h-10 sm:h-11 px-2.5 sm:px-3.5 rounded-full bg-white dark:bg-[#151519] border border-zinc-200/90 dark:border-white/[0.08] inline-flex items-center gap-1 sm:gap-1.5 font-mono text-xs sm:text-sm font-bold text-zinc-950 dark:text-white tabular-nums"
              >
                <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-500 dark:text-[#E5F73B]" aria-hidden="true" />
                <span>{dailyStreak}d</span>
              </div>

              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white dark:bg-[#151519] border border-zinc-200/90 dark:border-white/[0.08] flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:border-zinc-400 dark:hover:border-[#E5F73B]/50 transition-colors cursor-pointer"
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
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-full p-0.5 ring-2 ring-[#E5F73B] bg-[#111114] dark:bg-[#1D1D23] text-white font-bold text-xs flex items-center justify-center hover:scale-105 transition-transform cursor-pointer overflow-hidden"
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

          {/* Side-Swipeable Main Tab Viewport */}
          <div ref={swipeContainerRef} className="flex-1 min-w-0 touch-pan-y">
            <main key={activeTab} className={`flex-1 min-w-0 ${enterAnimClass}`}>
              {children}
            </main>
          </div>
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

      {/* Wider 5-Tab Mobile Floating Bottom Capsule Dock (< lg) with Finger-Tracked Indicator */}
      <nav
        aria-label="Mobile navigation"
        style={{ bottom: 'calc(16px + env(safe-area-inset-bottom, 0px))' }}
        className="lg:hidden fixed left-1/2 -translate-x-1/2 z-40 w-[calc(100%-24px)] max-w-[430px] p-1.5 rounded-full bg-white/95 dark:bg-[#141417]/94 backdrop-blur-md border border-zinc-200/95 dark:border-white/[0.11] shadow-[0_12px_34px_rgba(9,9,11,0.14)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.48)]"
      >
        <div className="relative grid grid-cols-5 items-center w-full">
          {/* Single GPU-Accelerated Sliding / Finger-Tracked Active Pill */}
          <div
            ref={dockPillRef}
            aria-hidden="true"
            data-testid="dock-active-pill"
            style={{
              width: `${100 / NAV_ITEMS.length}%`,
              transform: computeDockPillTransform(
                activeTabIndex,
                NAV_ITEMS.length,
                0,
                isReducedMotion
              ).transform,
            }}
            className="pointer-events-none absolute inset-y-0 left-0 rounded-full bg-[#E5F73B] border border-[#C6D91D] dark:border-transparent shadow-[0_4px_14px_rgba(164,184,0,0.28)] dark:shadow-[0_4px_16px_rgba(229,247,59,0.25)] will-change-transform"
          />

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
                className={`relative z-10 h-12 rounded-full flex flex-col items-center justify-center gap-0.5 px-1 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5F73B] ${
                  isActive
                    ? 'text-[#09090B]'
                    : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
                }`}
              >
                <span className="relative inline-flex items-center justify-center">
                  <Icon className="w-[18px] h-[18px] stroke-[2.2] shrink-0" aria-hidden="true" />
                  {item.isSoon && !isActive && (
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 rounded-full bg-[#5F6E00] dark:bg-[#E5F73B] absolute -top-0.5 -right-1.5 shadow-[0_0_6px_rgba(229,247,59,0.8)]"
                    />
                  )}
                </span>
                <span
                  className={`text-[10px] leading-none tracking-tight whitespace-nowrap ${
                    isActive ? 'font-extrabold text-[#09090B]' : 'font-semibold'
                  }`}
                >
                  {item.compactLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};

