import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Flame,
  Monitor,
  Moon,
  Play,
  Plus,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Table2,
  X,
} from 'lucide-react';
import type { ThemeMode } from '../types/workLog';
import { APK_DOWNLOAD_URL } from '../config/appConfig';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { BrandLogo } from './BrandLogo';
import studioHeroImg from '../assets/images/hero_studio_workstation_1796062527079.jpg';

interface IntroSlidesProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onComplete: () => void;
}

interface SlideMeta {
  id: number;
  eyebrow: string;
  title: string;
  highlight: string;
  subtitle: string;
}

const SLIDES: SlideMeta[] = [
  {
    id: 0,
    eyebrow: '01 · STUDIO OVERVIEW',
    title: 'Your Creative Studio,',
    highlight: 'Tracked',
    subtitle:
      'Every episodic show you produce across KukuFM, Story TV, and Pocket FM — unified in one calm, obsidian workspace.',
  },
  {
    id: 1,
    eyebrow: '02 · MULTI-EPISODE BUILDER',
    title: 'Log 1 or 5+ Episodes',
    highlight: 'in Seconds',
    subtitle:
      'Stack multiple episodes with exact MIN:SEC precision, auto-incrementing episode numbers, and live daily totals.',
  },
  {
    id: 2,
    eyebrow: '03 · MONTHLY VELOCITY',
    title: 'Own Your Monthly Hours',
    highlight: '& Streak',
    subtitle:
      'Watch your monthly goal fill up in real time with daily pace guidance, active streaks, and a 90-day activity heatmap.',
  },
  {
    id: 3,
    eyebrow: '04 · CLIENT-READY EXPORTS',
    title: 'Custom PDF, Excel',
    highlight: '& CSV Reports',
    subtitle:
      'Filter by Specific Month, Custom Date Range, or Duration Range to generate polished A4 PDF and multi-sheet Excel reports.',
  },
  {
    id: 4,
    eyebrow: '05 · EVERYWHERE YOU WORK',
    title: 'Install as PWA',
    highlight: 'or Android App',
    subtitle:
      'Launch full-screen on your phone or desktop as an installable PWA, or install the dedicated Android APK in seconds.',
  },
];

const OrbitalBackdrop: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <div
    aria-hidden="true"
    className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden"
  >
    <div
      className={`${
        compact ? 'w-[280px] h-[280px] sm:w-[340px] sm:h-[340px]' : 'w-[330px] h-[330px] sm:w-[440px] sm:h-[440px]'
      } rounded-full border border-zinc-900/[0.08] dark:border-white/[0.07] animate-orbit-48 relative`}
    >
      <span className="w-2.5 h-2.5 rounded-full bg-[#E5F73B] shadow-[0_0_16px_#E5F73B] absolute -top-1.5 left-1/2 -translate-x-1/2" />
      <span className="w-2 h-2 rounded-full bg-zinc-400/70 dark:bg-white/45 absolute bottom-10 -left-1" />
    </div>
    <div
      className={`${
        compact ? 'w-[210px] h-[210px] sm:w-[260px] sm:h-[260px]' : 'w-[240px] h-[240px] sm:w-[330px] sm:h-[330px]'
      } rounded-full border border-dashed border-zinc-900/[0.1] dark:border-[#E5F73B]/20 animate-orbit-36 absolute`}
    >
      <span className="w-2 h-2 rounded-full bg-[#E5F73B] shadow-[0_0_12px_#E5F73B] absolute top-10 -right-1" />
      <span className="w-1.5 h-1.5 rounded-full bg-zinc-400/80 dark:bg-white/55 absolute -bottom-1 left-1/3" />
    </div>
    <div
      className={`${
        compact ? 'w-[140px] h-[140px] sm:w-[175px] sm:h-[175px]' : 'w-[160px] h-[160px] sm:w-[220px] sm:h-[220px]'
      } rounded-full border border-zinc-900/[0.06] dark:border-white/[0.06] animate-orbit-24 absolute`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-[#E5F73B] absolute -top-0.5 right-1/3" />
    </div>
  </div>
);

export const IntroSlides: React.FC<IntroSlidesProps> = ({
  theme,
  onToggleTheme,
  onComplete,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [showPwaHelper, setShowPwaHelper] = useState(false);
  const [apkNotice, setApkNotice] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const isLast = activeIndex === SLIDES.length - 1;
  const slide = SLIDES[activeIndex];

  const handleNext = useCallback(() => {
    if (activeIndex < SLIDES.length - 1) {
      setActiveIndex((i) => i + 1);
    } else {
      onComplete();
    }
  }, [activeIndex, onComplete]);

  const handlePrev = useCallback(() => {
    if (activeIndex > 0) {
      setActiveIndex((i) => i - 1);
    }
  }, [activeIndex]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNext, handlePrev]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;

    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) handleNext();
      else handlePrev();
    }
  };

  const handleInstallPwa = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowPwaHelper(true);
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="min-h-dvh w-full ambient-canvas text-zinc-950 dark:text-white flex flex-col justify-between relative overflow-hidden select-none"
    >
      {/* Ambient edge-to-edge background orbital aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[720px] h-[340px] rounded-full bg-[#E5F73B]/10 blur-[110px]"
      />

      {/* TOP BAR */}
      <header className="relative z-20 w-full max-w-6xl mx-auto px-5 sm:px-8 pt-5 sm:pt-7 flex items-center justify-between gap-3">
        <BrandLogo variant="full" size="md" />

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="w-10 h-10 rounded-full fl-nested flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:border-zinc-400 dark:hover:border-[#E5F73B]/50 transition-colors cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="w-[18px] h-[18px]" aria-hidden="true" />
            ) : (
              <Moon className="w-[18px] h-[18px]" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onComplete}
            className="h-10 px-4 sm:px-5 rounded-full fl-nested hover:border-zinc-400 dark:hover:border-white/25 text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer"
          >
            Skip
          </button>
        </div>
      </header>

      {/* CENTER STAGE: ANIMATED VISUAL + EDITORIAL COPY */}
      <main className="relative z-10 flex-1 w-full max-w-5xl mx-auto px-5 sm:px-8 py-4 sm:py-6 flex flex-col items-center justify-center">
        {/* Visual Mockup Stage */}
        <div
          key={`visual-${activeIndex}`}
          className="relative w-full max-w-[540px] h-[310px] sm:h-[360px] flex items-center justify-center animate-panel-enter"
        >
          <OrbitalBackdrop />

          {/* SLIDE 1: Your Creative Studio, Tracked */}
          {activeIndex === 0 && (
            <div className="relative w-full h-full flex items-center justify-center">
              {/* Centered Squircle App Icon */}
              <div className="relative z-30 p-2 rounded-[30px] bg-white/90 dark:bg-[#111115]/95 border border-zinc-200 dark:border-white/15 shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
                <BrandLogo variant="iconOnly" size="xl" />
              </div>

              {/* Floating Episode Card 1 (Top-Left: KukuFM) */}
              <div className="animate-float absolute top-2 sm:top-6 left-0 sm:left-8 -rotate-6 w-[134px] sm:w-[178px] rounded-[20px] sm:rounded-[22px] p-2 sm:p-2.5 bg-white/95 dark:bg-[#16161B]/95 border border-zinc-200 dark:border-white/12 shadow-2xl z-20">
                <div className="relative h-12 sm:h-16 rounded-xl sm:rounded-2xl overflow-hidden bg-[#111114]">
                  <img
                    src={studioHeroImg}
                    alt="KukuFM episode frame"
                    className="w-full h-full object-cover grayscale contrast-125 opacity-80"
                  />
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[#111114]/80 border border-white/20 flex items-center justify-center">
                      <Play className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-[#E5F73B] text-[#E5F73B] ml-0.5" />
                    </span>
                  </span>
                </div>
                <div className="mt-1.5 sm:mt-2 flex items-center justify-between gap-1 px-0.5">
                  <span className="text-[10px] sm:text-[11px] font-bold text-zinc-950 dark:text-white truncate">
                    KukuFM · Ep 14
                  </span>
                  <span className="font-mono text-[9px] sm:text-[10px] font-bold text-[#5C6600] dark:text-[#E5F73B] tabular-nums shrink-0">
                    04:35
                  </span>
                </div>
              </div>

              {/* Floating Episode Card 2 (Right: Pocket FM) */}
              <div className="animate-float-delayed absolute top-1/2 -translate-y-1/2 right-0 sm:right-4 rotate-3 w-[130px] sm:w-[174px] rounded-[20px] sm:rounded-[22px] p-2 sm:p-2.5 bg-white/95 dark:bg-[#16161B]/95 border border-zinc-200 dark:border-white/12 shadow-2xl z-20">
                <div className="relative h-12 sm:h-16 rounded-xl sm:rounded-2xl overflow-hidden bg-[#111114]">
                  <img
                    src={studioHeroImg}
                    alt="Pocket FM episode frame"
                    className="w-full h-full object-cover object-right grayscale contrast-125 opacity-75"
                  />
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[#111114]/80 border border-white/20 flex items-center justify-center">
                      <Play className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-[#E5F73B] text-[#E5F73B] ml-0.5" />
                    </span>
                  </span>
                </div>
                <div className="mt-1.5 sm:mt-2 flex items-center justify-between gap-1 px-0.5">
                  <span className="text-[10px] sm:text-[11px] font-bold text-zinc-950 dark:text-white truncate">
                    Pocket FM · 21
                  </span>
                  <span className="font-mono text-[9px] sm:text-[10px] font-bold text-[#5C6600] dark:text-[#E5F73B] tabular-nums shrink-0">
                    05:10
                  </span>
                </div>
              </div>

              {/* Floating Episode Card 3 (Bottom-Left: Story TV) */}
              <div className="animate-float-slow absolute bottom-2 sm:bottom-6 left-1 sm:left-12 rotate-6 w-[134px] sm:w-[178px] rounded-[20px] sm:rounded-[22px] p-2 sm:p-2.5 bg-white/95 dark:bg-[#16161B]/95 border border-zinc-200 dark:border-white/12 shadow-2xl z-20">
                <div className="relative h-12 sm:h-16 rounded-xl sm:rounded-2xl overflow-hidden bg-[#111114]">
                  <img
                    src={studioHeroImg}
                    alt="Story TV episode frame"
                    className="w-full h-full object-cover object-left grayscale contrast-125 opacity-80"
                  />
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[#111114]/80 border border-white/20 flex items-center justify-center">
                      <Play className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-[#E5F73B] text-[#E5F73B] ml-0.5" />
                    </span>
                  </span>
                </div>
                <div className="mt-1.5 sm:mt-2 flex items-center justify-between gap-1 px-0.5">
                  <span className="text-[10px] sm:text-[11px] font-bold text-zinc-950 dark:text-white truncate">
                    Story TV · Ep 08
                  </span>
                  <span className="font-mono text-[9px] sm:text-[10px] font-bold text-[#5C6600] dark:text-[#E5F73B] tabular-nums shrink-0">
                    03:20
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* SLIDE 2: Log 1 or 5+ Episodes in Seconds */}
          {activeIndex === 1 && (
            <div className="relative z-20 w-full max-w-[330px] sm:max-w-[360px] fl-card p-5 shadow-2xl">
              <div className="flex items-center justify-between mb-3.5">
                <span className="font-mono text-[11px] font-bold tracking-wider text-zinc-500 dark:text-zinc-400">
                  MULTI-EPISODE LOGGING
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#E5F73B]/15 border border-[#E5F73B]/35 font-mono text-[10px] font-bold text-[#5C6600] dark:text-[#E5F73B]">
                  MIN : SEC
                </span>
              </div>

              <div className="space-y-2.5">
                {[
                  { ep: 'Ep 14', min: '02', sec: '15', cls: 'animate-stagger-1' },
                  { ep: 'Ep 15', min: '03', sec: '40', cls: 'animate-stagger-2' },
                  { ep: 'Ep 16', min: '01', sec: '55', cls: 'animate-stagger-3' },
                ].map((row) => (
                  <div
                    key={row.ep}
                    className={`${row.cls} px-3.5 py-2.5 rounded-2xl fl-nested flex items-center justify-between`}
                  >
                    <span className="px-2.5 py-1 rounded-full bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/[0.07] text-xs font-bold text-zinc-900 dark:text-zinc-100">
                      {row.ep}
                    </span>
                    <div className="flex items-center gap-1.5 font-mono tabular-nums">
                      <span className="text-base font-extrabold text-zinc-950 dark:text-white">
                        {row.min}
                      </span>
                      <span className="text-zinc-400 font-bold">:</span>
                      <span className="text-base font-extrabold text-zinc-950 dark:text-white">
                        {row.sec}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-2.5 h-9 rounded-full border border-dashed border-zinc-300 dark:border-white/15 flex items-center justify-center gap-1.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Episode</span>
              </div>

              {/* Pulsing Daily Total Volt Badge */}
              <div className="mt-3.5 h-11 px-4 rounded-full bg-[#E5F73B] text-[#09090B] flex items-center justify-between animate-volt-pulse">
                <span className="text-xs font-extrabold tracking-tight">Daily Total</span>
                <span className="font-mono text-sm font-extrabold tabular-nums">07m 50s</span>
              </div>
            </div>
          )}

          {/* SLIDE 3: Own Your Monthly Hours & Streak */}
          {activeIndex === 2 && (
            <div className="relative z-20 w-full max-w-[370px] sm:max-w-[420px]">
              {/* Floating Daily Streak Flame Pill */}
              <div className="animate-float absolute -top-5 right-3 sm:right-5 z-30 h-10 px-4 rounded-full bg-[#111114] text-white border border-white/15 shadow-xl inline-flex items-center gap-2">
                <Flame className="w-4 h-4 text-[#E5F73B]" aria-hidden="true" />
                <span className="font-mono text-xs font-extrabold text-[#E5F73B] tabular-nums">
                  12
                </span>
                <span className="text-xs font-bold">Day Streak</span>
              </div>

              {/* Monthly Output Hero Card with Monochrome Studio Backdrop */}
              <div className="relative rounded-[28px] overflow-hidden border border-zinc-200 dark:border-white/12 bg-[#111115] text-white shadow-2xl p-6 sm:p-7">
                <img
                  src={studioHeroImg}
                  alt="AI video production studio"
                  className="pointer-events-none absolute inset-y-0 right-0 w-3/5 h-full object-cover grayscale contrast-125 opacity-45"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#111115] via-[#111115]/92 to-[#111115]/25"
                />

                <div className="relative z-10">
                  <p className="text-xs font-semibold text-zinc-400">Monthly Output</p>
                  <div className="mt-1.5 font-mono text-4xl sm:text-[44px] font-extrabold tracking-tight text-white tabular-nums leading-none">
                    18h 42m
                  </div>
                  <p className="mt-2 font-mono text-xs text-zinc-400 tabular-nums">
                    Goal: 24h · 36 episodes logged
                  </p>

                  {/* Hatched Progress Bar Animating to 78% */}
                  <div className="mt-6 flex items-center gap-3">
                    <div className="flex-1 h-4 rounded-full hatched-track bg-white/[0.06] border border-white/10 overflow-hidden">
                      <div className="h-full rounded-full bg-[#E5F73B] animate-progress-78" />
                    </div>
                    <span className="font-mono text-sm font-extrabold text-[#E5F73B] tabular-nums shrink-0">
                      78%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SLIDE 4: Custom PDF, Excel & CSV Reports */}
          {activeIndex === 3 && (
            <div className="relative z-20 w-full max-w-[460px] flex flex-col items-center">
              {/* Custom Filter Pill Floating Above */}
              <div className="animate-stagger-1 mb-6 px-4 py-2 rounded-full bg-[#111114] dark:bg-[#191920] text-white border border-[#E5F73B]/45 shadow-lg inline-flex items-center gap-2 text-xs font-semibold">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#E5F73B]" aria-hidden="true" />
                <span className="font-mono text-[11px] tabular-nums">
                  Dec 1 – Dec 31 · Min 5m
                </span>
              </div>

              {/* 3-Card Fanned Export Stack */}
              <div className="relative w-full h-[206px] flex items-center justify-center">
                {/* Left Card: CSV Sheet */}
                <div className="animate-stagger-2 absolute left-0 sm:left-2 top-6 -rotate-10 w-[144px] sm:w-[164px] fl-card p-3.5 shadow-xl">
                  <div className="w-9 h-9 rounded-xl bg-zinc-900 dark:bg-white/10 text-[#E5F73B] flex items-center justify-center mb-2.5">
                    <Table2 className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <p className="text-xs font-extrabold text-zinc-950 dark:text-white">CSV Sheet</p>
                  <p className="font-mono text-[10px] text-zinc-500 mt-0.5">UTF-8 Ready</p>
                  <div className="mt-3 space-y-1.5">
                    <div className="h-1.5 w-4/5 rounded-full bg-zinc-200 dark:bg-white/10" />
                    <div className="h-1.5 w-3/5 rounded-full bg-zinc-200 dark:bg-white/10" />
                  </div>
                </div>

                {/* Right Card: XLSX Workbook (right-aligned so title stays fully readable) */}
                <div className="animate-stagger-3 absolute right-0 sm:right-2 top-6 rotate-10 w-[144px] sm:w-[164px] fl-card p-3.5 shadow-xl text-right flex flex-col items-end">
                  <div className="w-9 h-9 rounded-xl bg-zinc-900 dark:bg-white/10 text-[#E5F73B] flex items-center justify-center mb-2.5">
                    <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <p className="text-xs font-extrabold text-zinc-950 dark:text-white">
                    XLSX Sheet
                  </p>
                  <p className="font-mono text-[10px] text-zinc-500 mt-0.5">2-Tab Workbook</p>
                  <div className="mt-3 w-full space-y-1.5 flex flex-col items-end">
                    <div className="h-1.5 w-4/5 rounded-full bg-zinc-200 dark:bg-white/10" />
                    <div className="h-1.5 w-2/3 rounded-full bg-zinc-200 dark:bg-white/10" />
                  </div>
                </div>

                {/* Center Hero Card: A4 PDF */}
                <div className="animate-stagger-1 relative z-20 w-[162px] sm:w-[184px] rounded-[24px] p-4 bg-[#111115] text-white border border-[#E5F73B]/50 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-9 h-9 rounded-xl bg-[#E5F73B] text-[#09090B] flex items-center justify-center">
                      <FileText className="w-4 h-4 stroke-[2.4]" aria-hidden="true" />
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-white/10 font-mono text-[10px] font-bold text-[#E5F73B]">
                      A4 PDF
                    </span>
                  </div>
                  <p className="text-sm font-extrabold">Studio Report</p>
                  <p className="font-mono text-[10px] text-zinc-400 mt-0.5 truncate">
                    FrameLog_Dec_2026.pdf
                  </p>
                  <div className="mt-3.5 pt-3 border-t border-white/10 flex items-center justify-between font-mono text-[11px] tabular-nums">
                    <span className="text-zinc-400">Total</span>
                    <span className="font-bold text-[#E5F73B]">18h 42m</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SLIDE 5: Install as PWA or Android App */}
          {activeIndex === 4 && (
            <div className="relative z-20 w-full max-w-[410px] flex flex-col items-center">
              <div className="relative w-full flex items-end justify-center gap-3 sm:gap-4">
                {/* Desktop Studio Frame */}
                <div className="animate-stagger-1 w-[210px] sm:w-[250px] rounded-[24px] overflow-hidden border border-zinc-200 dark:border-white/15 bg-[#111115] shadow-2xl">
                  <div className="h-6 px-3 bg-[#1A1A20] border-b border-white/[0.07] flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-zinc-600" />
                    <span className="w-2 h-2 rounded-full bg-zinc-600" />
                    <span className="w-2 h-2 rounded-full bg-[#E5F73B]" />
                    <Monitor className="w-3 h-3 text-zinc-500 ml-auto" aria-hidden="true" />
                  </div>
                  <div className="relative h-[132px] p-4 flex flex-col items-center justify-center">
                    <img
                      src={studioHeroImg}
                      alt="Desktop PWA studio preview"
                      className="absolute inset-0 w-full h-full object-cover grayscale opacity-30"
                    />
                    <div className="relative z-10 flex flex-col items-center">
                      <BrandLogo variant="iconOnly" size="lg" />
                      <span className="mt-2 font-mono text-[11px] font-bold text-[#E5F73B]">
                        Standalone PWA
                      </span>
                    </div>
                  </div>
                </div>

                {/* Mobile Android Frame */}
                <div className="animate-stagger-2 w-[112px] sm:w-[126px] rounded-[26px] p-2.5 border-2 border-zinc-300 dark:border-white/20 bg-[#111115] text-white shadow-2xl flex flex-col items-center">
                  <div className="w-10 h-1 rounded-full bg-white/20 mb-3" />
                  <BrandLogo variant="iconOnly" size="md" />
                  <p className="mt-2.5 text-[11px] font-bold">FrameLog</p>
                  <span className="mt-1 px-2 py-0.5 rounded-full bg-[#E5F73B]/15 text-[#E5F73B] font-mono text-[9px] font-bold">
                    APK
                  </span>
                  <div className="mt-3 w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full w-3/4 bg-[#E5F73B] rounded-full" />
                  </div>
                </div>
              </div>

              {/* Dual Highlight Action Tags */}
              <div className="animate-stagger-3 mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleInstallPwa()}
                  className="h-9 px-3.5 rounded-full fl-nested hover:border-zinc-400 dark:hover:border-[#E5F73B]/60 inline-flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-white transition-colors cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5 text-[#5C6600] dark:text-[#E5F73B]" aria-hidden="true" />
                  <span>{isInstalled ? 'PWA Installed' : 'Installable PWA'}</span>
                </button>
                <a
                  href={APK_DOWNLOAD_URL}
                  download="FrameLog-latest.apk"
                  onClick={() => setApkNotice(true)}
                  className="h-9 px-3.5 rounded-full bg-[#111114] dark:bg-[#1D1D24] hover:border-[#E5F73B]/60 border border-zinc-800 dark:border-white/15 inline-flex items-center gap-1.5 text-xs font-bold text-white transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-[#E5F73B]" aria-hidden="true" />
                  <span>Android APK Ready</span>
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Slide Editorial Copy */}
        <div
          key={`copy-${activeIndex}`}
          className="mt-4 sm:mt-6 text-center max-w-xl mx-auto animate-panel-enter"
        >
          <p className="font-mono text-[11px] font-bold tracking-[0.14em] text-[#5C6600] dark:text-[#E5F73B]">
            {slide.eyebrow}
          </p>
          <h1 className="mt-2.5 text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-[-0.03em] leading-[1.1] text-zinc-950 dark:text-white">
            {slide.title}{' '}
            <span className="text-[#5C6600] dark:text-[#E5F73B]">{slide.highlight}</span>
          </h1>
          <p className="mt-3 text-sm sm:text-[15px] text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-md mx-auto">
            {slide.subtitle}
          </p>
        </div>
      </main>

      {/* BOTTOM CONTROL BAR: Progress Pills + Signature Pill CTA */}
      <footer className="relative z-20 w-full max-w-5xl mx-auto px-5 sm:px-8 pb-7 sm:pb-10 pt-2">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-5">
          {/* Animated Progress Indicator Pills */}
          <div
            role="tablist"
            aria-label="Intro slides"
            className="flex items-center gap-2"
          >
            {SLIDES.map((item, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Go to slide ${idx + 1}: ${item.title} ${item.highlight}`}
                  onClick={() => setActiveIndex(idx)}
                  className={`h-2.5 rounded-full transition-all duration-300 cursor-pointer ${
                    active
                      ? 'w-9 bg-[#111114] dark:bg-[#E5F73B]'
                      : 'w-2.5 bg-zinc-300 dark:bg-white/20 hover:bg-zinc-400 dark:hover:bg-white/40'
                  }`}
                />
              );
            })}
          </div>

          {/* Navigation Buttons */}
          <div className="w-full sm:w-auto flex items-center gap-2.5">
            {activeIndex > 0 && (
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous slide"
                className="w-14 h-14 rounded-full fl-nested hover:border-zinc-400 dark:hover:border-white/25 flex items-center justify-center text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={handleNext}
              className="btn-volt-sheen group flex-1 sm:flex-initial sm:min-w-[210px] h-14 pl-6 pr-2 rounded-full bg-[#111114] dark:bg-[#1B1B22] hover:bg-[#1B1B22] dark:hover:bg-[#23232C] text-white border border-zinc-900/15 dark:border-white/12 hover:border-[#E5F73B]/45 hover:shadow-[0_0_24px_rgba(229,247,59,0.2)] active:scale-[0.98] transition-all duration-150 flex items-center justify-between gap-5 shadow-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5F73B]"
            >
              <span className="text-[15px] font-bold tracking-tight whitespace-nowrap">
                {isLast ? 'Get Started' : 'Next'}
              </span>
              <span className="w-10 h-10 rounded-full bg-[#E5F73B] group-hover:bg-[#D8EB2B] text-[#09090B] flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:translate-x-0.5">
                <ArrowRight className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
              </span>
            </button>
          </div>
        </div>
      </footer>

      {/* PWA Install Guide Modal (iOS / Fallback) */}
      {showPwaHelper && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="intro-pwa-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowPwaHelper(false);
          }}
        >
          <div className="w-full max-w-sm fl-card bg-white dark:bg-[#141418] p-6 relative animate-panel-enter space-y-4">
            <button
              type="button"
              onClick={() => setShowPwaHelper(false)}
              aria-label="Close install helper"
              className="absolute top-4 right-4 w-9 h-9 rounded-full fl-nested flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <h3 id="intro-pwa-title" className="text-lg font-extrabold text-zinc-950 dark:text-white">
              {isInstalled ? 'FrameLog is Installed' : 'Add to Home Screen'}
            </h3>
            <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
              {isInstalled ? (
                'You are already running FrameLog in full-screen standalone mode.'
              ) : isIOS ? (
                <>
                  1. Tap <strong>Share</strong> in Safari.
                  <br />
                  2. Scroll down and select <strong>Add to Home Screen</strong>.
                </>
              ) : (
                <>
                  1. Open your browser menu (<strong>⋮</strong>) or install icon in the address bar.
                  <br />
                  2. Choose <strong>Install App</strong> for full-screen studio access.
                </>
              )}
            </p>
            <button
              type="button"
              onClick={() => setShowPwaHelper(false)}
              className="w-full h-11 rounded-full bg-[#E5F73B] hover:bg-[#D8EB2B] text-[#09090B] text-xs font-bold cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* Android APK Download Helper Toast */}
      {apkNotice && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 max-w-sm w-[calc(100%-2rem)] rounded-2xl bg-[#111115] text-white border border-[#E5F73B]/40 p-3.5 shadow-2xl flex items-start gap-2.5 animate-panel-enter"
        >
          <CheckCircle2 className="w-4 h-4 text-[#E5F73B] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-xs text-zinc-200 leading-relaxed flex-1">
            Downloading <strong>FrameLog-latest.apk</strong>. Open it from Downloads and tap{' '}
            <strong>Install</strong>.
          </p>
          <button
            type="button"
            onClick={() => setApkNotice(false)}
            aria-label="Dismiss APK notice"
            className="text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
