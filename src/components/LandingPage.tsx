import React, { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  Flame,
  Layers,
  Moon,
  Palette,
  Play,
  Smartphone,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import type { ThemeMode } from '../types/workLog';
import { APP_VERSION, APK_DOWNLOAD_URL } from '../config/appConfig';
import { BrandLogo } from './BrandLogo';
import { VoltStarburst } from './BrandIcons';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface LandingPageProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onLaunchApp: () => void;
  onOpenIntro?: () => void;
}

const FEATURES = [
  {
    icon: Clock,
    title: 'Multi-Episode MIN:SEC Builder',
    description:
      'Log single episodes or stack full daily batches with separate minutes & seconds and auto-incrementing episode numbers.',
  },
  {
    icon: Layers,
    title: 'Creative & Revision Notes',
    description:
      'Dedicated free-text logs for Creations, Corrections, Extra Corrections, and workflow remarks — zero awkward counters.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Smart CSV, Excel & PDF Reports',
    description:
      'Filter by Specific Month, This Week, Custom Date Range, or exact Duration Range to export client-ready reports.',
  },
  {
    icon: Flame,
    title: 'Monthly Hours & Daily Streak',
    description:
      'Track exact monthly production totals, daily averages, active streaks, and hatched goal progress bars in real time.',
  },
  {
    icon: Palette,
    title: 'Volt Obsidian & Daylight Themes',
    description:
      'Switch instantly between high-contrast Obsidian Dark for late-night renders and crisp Daylight mode.',
  },
  {
    icon: Smartphone,
    title: 'Installable PWA & Android APK',
    description:
      'Add FrameLog directly to your home screen or install the Android package for 1-tap studio logging anywhere.',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Pick Date & Brand',
    detail: 'Choose Today, Yesterday, or any date and tap KukuFM, Story TV, Pocket FM, or your own custom platform.',
  },
  {
    step: '02',
    title: 'Add Episodes & MIN:SEC',
    detail: 'Stack one or multiple episodes with exact minute/second durations plus creation and revision notes.',
  },
  {
    step: '03',
    title: 'Track Month & Export Reports',
    detail: 'Watch your monthly output climb automatically and export polished CSV, Excel, or A4 PDF reports anytime.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  theme,
  onToggleTheme,
  onLaunchApp,
  onOpenIntro,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showApkModal, setShowApkModal] = useState(false);
  const [showPwaModal, setShowPwaModal] = useState(false);

  const handleInstallPwaClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowPwaModal(true);
  };

  return (
    <div className="min-h-dvh ambient-canvas text-zinc-950 dark:text-white flex flex-col overflow-x-clip">
      {/* 1. STICKY GLASS-MATTE NAVBAR */}
      <header className="sticky top-0 z-40 bg-white/85 dark:bg-[#08080A]/85 backdrop-blur-md border-b border-zinc-200/80 dark:border-white/[0.07]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="#top" className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5F73B] rounded-xl">
            <BrandLogo variant="full" size="md" />
          </a>

          <nav aria-label="Landing sections" className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-600 dark:text-zinc-400">
            <a href="#features" className="hover:text-zinc-950 dark:hover:text-white transition-colors">
              Features
            </a>
            <a href="#workflow" className="hover:text-zinc-950 dark:hover:text-white transition-colors">
              Workflow
            </a>
            <a href="#download" className="hover:text-zinc-950 dark:hover:text-white transition-colors">
              Download
            </a>
            {onOpenIntro && (
              <button
                type="button"
                onClick={onOpenIntro}
                className="inline-flex items-center gap-1.5 hover:text-zinc-950 dark:hover:text-[#E5F73B] transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                <span>Product Tour</span>
              </button>
            )}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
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
              onClick={onLaunchApp}
              className="h-10 px-4 sm:px-5 rounded-full bg-[#E5F73B] hover:bg-[#D8EB2B] text-[#09090B] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs whitespace-nowrap"
            >
              <span>Open App</span>
              <ArrowRight className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* 2. HERO SECTION WITH ORBITAL RINGS & PREVIEW SHOWCASE */}
      <main id="top" className="flex-1">
        <section className="relative pt-14 sm:pt-20 pb-16 sm:pb-24 px-4 sm:px-6 overflow-hidden">
          {/* Subtle Animated Orbital Atom Rings */}
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden"
          >
            <div className="w-[420px] h-[420px] sm:w-[680px] sm:h-[680px] rounded-full border border-zinc-900/[0.06] dark:border-white/[0.05] animate-orbit-48 relative">
              <span className="w-2.5 h-2.5 rounded-full bg-[#E5F73B] shadow-[0_0_16px_#E5F73B] absolute -top-1 left-1/2 -translate-x-1/2" />
            </div>
            <div className="w-[300px] h-[300px] sm:w-[490px] sm:h-[490px] rounded-full border border-dashed border-zinc-900/[0.08] dark:border-white/[0.06] animate-orbit-36 absolute" />
          </div>

          <div className="relative z-10 max-w-5xl mx-auto text-center">
            <h1 className="text-4xl sm:text-6xl lg:text-[68px] font-extrabold tracking-tight leading-[1.06] text-zinc-950 dark:text-white">
              Log Every AI Episode.
              <br />
              Master Your{' '}
              <span className="relative inline-flex items-center gap-1.5 text-[#5C6600] dark:text-[#E5F73B]">
                <span>Flow.</span>
                <VoltStarburst className="w-7 h-7 sm:w-10 sm:h-10 -mt-5 sm:-mt-7 shrink-0" />
              </span>
            </h1>

            <p className="mt-5 text-base sm:text-lg text-zinc-600 dark:text-zinc-400 max-w-2xl mx-auto leading-relaxed">
              The dedicated production workspace for AI video creators building episodic shows for{' '}
              <span className="font-semibold text-zinc-900 dark:text-zinc-200">KukuFM</span>,{' '}
              <span className="font-semibold text-zinc-900 dark:text-zinc-200">Story TV</span>, and{' '}
              <span className="font-semibold text-zinc-900 dark:text-zinc-200">Pocket FM</span>.
              Track exact episode durations, notes, and client-ready reports without spreadsheets.
            </p>

            {/* Dual Primary CTAs */}
            <div className="mt-8 sm:mt-10 flex flex-col sm:flex-row items-center justify-center gap-3.5">
              {/* CTA 1: Download Android APK (direct anchor download + 2-step helper modal) */}
              <a
                href={APK_DOWNLOAD_URL}
                download="FrameLog-latest.apk"
                onClick={() => setShowApkModal(true)}
                className="btn-volt-sheen group w-full sm:w-auto h-14 pl-6 pr-2 rounded-full bg-[#111114] dark:bg-[#1C1C23] hover:bg-[#1B1B22] dark:hover:bg-[#24242E] text-white border border-zinc-800 dark:border-white/12 hover:border-[#E5F73B]/45 hover:shadow-[0_0_24px_rgba(229,247,59,0.2)] active:scale-[0.98] flex items-center justify-between sm:justify-center gap-4 shadow-xl transition-all duration-150 cursor-pointer"
              >
                <span className="text-[15px] font-semibold tracking-tight whitespace-nowrap">
                  Download Android APK
                </span>
                <span className="w-10 h-10 rounded-full bg-[#E5F73B] group-hover:bg-[#D8EB2B] text-[#09090B] flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:translate-y-0.5">
                  <Download className="w-5 h-5 stroke-[2.3]" aria-hidden="true" />
                </span>
              </a>

              {/* CTA 2: Install PWA / Launch App */}
              <button
                type="button"
                onClick={() => void handleInstallPwaClick()}
                className="w-full sm:w-auto h-14 px-6 rounded-full bg-white dark:bg-[#151519] hover:bg-zinc-50 dark:hover:bg-[#1D1D24] text-zinc-950 dark:text-white border border-zinc-300 dark:border-white/15 font-semibold text-[15px] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Smartphone className="w-4 h-4 text-[#7A8700] dark:text-[#E5F73B]" aria-hidden="true" />
                <span>{isInstalled ? 'PWA Installed · Open Guide' : 'Install PWA / Launch App'}</span>
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
              <button
                type="button"
                onClick={onLaunchApp}
                className="text-xs sm:text-sm font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-[#E5F73B] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>Open web studio right away</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>

              {onOpenIntro && (
                <button
                  type="button"
                  onClick={onOpenIntro}
                  className="text-xs sm:text-sm font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-[#E5F73B] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current text-[#5C6600] dark:text-[#E5F73B]" aria-hidden="true" />
                  <span>Watch Intro</span>
                </button>
              )}
            </div>

            {/* 3-Card Interactive Studio Preview Showcase (Inspired by reference layout) */}
            <div className="mt-12 sm:mt-16 grid grid-cols-1 md:grid-cols-3 gap-4 text-left">
              {/* Preview Card 1: Multi-Episode MIN:SEC */}
              <div className="fl-card p-5 flex flex-col justify-between space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                      Multi-Episode
                    </h2>
                    <p className="font-mono text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                      MIN : SEC Precision
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#E5F73B] text-[#09090B] font-mono text-xs font-bold tabular-nums">
                    08:25
                  </span>
                </div>

                <div className="space-y-2">
                  <div className="px-3.5 py-2.5 rounded-2xl fl-nested flex items-center justify-between font-mono text-xs">
                    <span className="font-bold text-zinc-900 dark:text-zinc-100">Ep 14</span>
                    <span className="text-[#5C6600] dark:text-[#E5F73B] font-bold tabular-nums">
                      04:35
                    </span>
                  </div>
                  <div className="px-3.5 py-2.5 rounded-2xl fl-nested flex items-center justify-between font-mono text-xs">
                    <span className="font-bold text-zinc-900 dark:text-zinc-100">Ep 15</span>
                    <span className="text-[#5C6600] dark:text-[#E5F73B] font-bold tabular-nums">
                      03:50
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 pt-1">
                  <span className="px-2.5 py-1 rounded-full bg-zinc-900 text-white dark:bg-[#23232A] text-[11px] font-semibold">
                    KukuFM
                  </span>
                  <span className="px-2.5 py-1 rounded-full fl-nested text-zinc-600 dark:text-zinc-300 text-[11px] font-semibold">
                    Story TV
                  </span>
                  <span className="px-2.5 py-1 rounded-full fl-nested text-zinc-600 dark:text-zinc-300 text-[11px] font-semibold">
                    Pocket FM
                  </span>
                </div>
              </div>

              {/* Preview Card 2: Custom PDF & Excel Reports */}
              <div className="fl-card p-5 flex flex-col justify-between space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                      Custom PDF &amp; Excel
                    </h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Filter by Month or Duration
                    </p>
                  </div>
                  <FileText className="w-5 h-5 text-[#7A8700] dark:text-[#E5F73B] shrink-0" aria-hidden="true" />
                </div>

                <div className="rounded-2xl p-3.5 bg-[#111114] text-white border border-zinc-800 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono text-[#E5F73B] font-semibold">
                      FrameLog_Dec_2026.pdf
                    </span>
                    <span className="text-zinc-400">A4 Print</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono">
                    <div className="p-2 rounded-lg bg-white/[0.06]">
                      <div className="text-zinc-400">OUTPUT</div>
                      <div className="font-bold text-white mt-0.5">18h 42m</div>
                    </div>
                    <div className="p-2 rounded-lg bg-white/[0.06]">
                      <div className="text-zinc-400">EPISODES</div>
                      <div className="font-bold text-[#E5F73B] mt-0.5">42 Eps</div>
                    </div>
                    <div className="p-2 rounded-lg bg-white/[0.06]">
                      <div className="text-zinc-400">SHEETS</div>
                      <div className="font-bold text-white mt-0.5">.xlsx</div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                  <span>UTF-8 CSV · 2-Sheet Excel · PDF</span>
                  <span className="font-mono font-bold text-zinc-900 dark:text-white">1-Click</span>
                </div>
              </div>

              {/* Preview Card 3: Daily Streak & Goals */}
              <div className="fl-card p-5 flex flex-col justify-between space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                      Monthly Output &amp; Streak
                    </h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Real-Time Studio Velocity
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full fl-nested font-mono text-xs font-bold text-zinc-900 dark:text-[#E5F73B] tabular-nums">
                    <Flame className="w-3.5 h-3.5 text-amber-500 dark:text-[#E5F73B]" aria-hidden="true" />
                    <span>7d</span>
                  </span>
                </div>

                <div>
                  <div className="font-mono text-3xl font-bold tracking-tight text-zinc-950 dark:text-white tabular-nums">
                    18h 42m
                    <span className="text-sm font-semibold text-zinc-400 ml-1">:15s</span>
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                    Monthly Goal · 18.7h / 30h target
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="h-3 w-full rounded-full hatched-track bg-zinc-200/80 dark:bg-white/[0.05] overflow-hidden border border-zinc-200 dark:border-white/[0.06]">
                    <div className="h-full w-[62%] rounded-full bg-[#E5F73B]" />
                  </div>
                  <div className="flex items-center justify-between font-mono text-xs tabular-nums">
                    <span className="text-zinc-500 dark:text-zinc-400">Goal Progress</span>
                    <span className="font-bold text-[#5C6600] dark:text-[#E5F73B]">62%</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. FEATURES BENTO GRID (6 CARDS) */}
        <section id="features" className="py-16 sm:py-20 px-4 sm:px-6 border-t border-zinc-200/70 dark:border-white/[0.06]">
          <div className="max-w-6xl mx-auto space-y-10">
            <div className="max-w-2xl">
              <span className="text-xs font-mono font-bold uppercase tracking-widest text-[#5C6600] dark:text-[#E5F73B]">
                Built for Episodic Creators
              </span>
              <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-950 dark:text-white">
                Everything your daily AI video workflow needs.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div key={feat.title} className="fl-card fl-card-interactive p-6 space-y-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-[#111114] dark:bg-[#E5F73B]/14 text-[#E5F73B] flex items-center justify-center">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                      {feat.title}
                    </h3>
                    <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      {feat.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4. 3-STEP CREATOR WORKFLOW STRIP */}
        <section id="workflow" className="py-16 sm:py-20 px-4 sm:px-6 border-t border-zinc-200/70 dark:border-white/[0.06]">
          <div className="max-w-6xl mx-auto space-y-10">
            <div className="max-w-2xl">
              <span className="text-xs font-mono font-bold uppercase tracking-widest text-[#5C6600] dark:text-[#E5F73B]">
                3-Step Creator Flow
              </span>
              <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-950 dark:text-white">
                From final render to logged episode in 15 seconds.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {WORKFLOW_STEPS.map((item) => (
                <div key={item.step} className="fl-card p-6 space-y-3">
                  <div className="inline-flex items-center gap-2 font-mono text-xs font-bold text-[#09090B] bg-[#E5F73B] px-3 py-1 rounded-full">
                    <span>STEP {item.step}</span>
                  </div>
                  <h3 className="text-lg font-bold text-zinc-950 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. FINAL DOWNLOAD BANNER */}
        <section id="download" className="py-16 sm:py-24 px-4 sm:px-6 border-t border-zinc-200/70 dark:border-white/[0.06]">
          <div className="max-w-4xl mx-auto">
            <div className="rounded-[32px] p-8 sm:p-12 bg-[#111114] text-white border border-zinc-800 dark:border-white/[0.1] shadow-2xl text-center relative overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[380px] h-[200px] rounded-full bg-[#E5F73B]/15 blur-3xl"
              />

              <div className="relative z-10 flex flex-col items-center">
                <BrandLogo variant="iconOnly" size="xl" />

                <div className="mt-5 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.07] border border-white/10 font-mono text-xs font-semibold text-[#E5F73B]">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>FrameLog {APP_VERSION}</span>
                </div>

                <h2 className="mt-4 text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
                  Start tracking your studio flow today.
                </h2>
                <p className="mt-2.5 text-sm sm:text-base text-zinc-400 max-w-lg">
                  Clean real-time logging for AI video episode creators. Launch right in your browser or grab the Android package.
                </p>

                <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={onLaunchApp}
                    className="w-full sm:w-auto h-13 px-7 rounded-full bg-[#E5F73B] hover:bg-[#D8EB2B] text-[#09090B] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>Launch Web App</span>
                    <ArrowRight className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                  </button>

                  <a
                    href={APK_DOWNLOAD_URL}
                    download="FrameLog-latest.apk"
                    onClick={() => setShowApkModal(true)}
                    className="w-full sm:w-auto h-13 px-7 rounded-full bg-white/[0.07] hover:bg-white/[0.13] text-white border border-white/15 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-[#E5F73B]" aria-hidden="true" />
                    <span>Download Android APK</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* MINIMAL FOOTER */}
      <footer className="py-8 px-4 sm:px-6 border-t border-zinc-200/80 dark:border-white/[0.06]">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
          <BrandLogo variant="full" size="sm" />
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
            <p className="flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-[#7A8700] dark:text-[#E5F73B]" aria-hidden="true" />
              <span>© 2026 FrameLog. Crafted for AI Video Episode Creators.</span>
            </p>
            <span className="inline-flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
              <span className="w-1.5 h-1.5 rounded-full bg-[#E5F73B]" aria-hidden="true" />
              <span>Built by Nihal Pawar</span>
            </span>
          </div>
        </div>
      </footer>

      {/* ANDROID APK 2-STEP INSTALL GUIDE MODAL */}
      {showApkModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="apk-guide-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowApkModal(false);
          }}
        >
          <div className="w-full max-w-md fl-card bg-white dark:bg-[#141418] p-6 relative animate-panel-enter space-y-5">
            <button
              type="button"
              onClick={() => setShowApkModal(false)}
              aria-label="Close Android APK guide"
              className="absolute top-4 right-4 w-9 h-9 rounded-full fl-nested flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3">
              <BrandLogo variant="iconOnly" size="md" />
              <div>
                <h3 id="apk-guide-title" className="text-lg font-extrabold text-zinc-950 dark:text-white">
                  Install FrameLog on Android
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Package {APP_VERSION} · 2 quick steps
                </p>
              </div>
            </div>

            <ol className="space-y-3 text-sm text-zinc-700 dark:text-zinc-300">
              <li className="p-3.5 rounded-2xl fl-nested flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-[#E5F73B] text-[#09090B] font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <span>
                  Open <strong className="text-zinc-950 dark:text-white">FrameLog-latest.apk</strong> from your Android Downloads notification bar.
                </span>
              </li>
              <li className="p-3.5 rounded-2xl fl-nested flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-[#E5F73B] text-[#09090B] font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <span>
                  If prompted, allow <strong className="text-zinc-950 dark:text-white">Install unknown apps</strong> for your browser, then tap <strong className="text-zinc-950 dark:text-white">Install</strong> and open FrameLog.
                </span>
              </li>
            </ol>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <a
                href={APK_DOWNLOAD_URL}
                download="FrameLog-latest.apk"
                className="flex-1 h-11 px-4 rounded-full fl-nested hover:border-zinc-400 dark:hover:border-[#E5F73B]/50 text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Download Again</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  setShowApkModal(false);
                  onLaunchApp();
                }}
                className="flex-1 h-11 px-4 rounded-full bg-[#E5F73B] hover:bg-[#D8EB2B] text-[#09090B] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Launch Web App</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PWA INSTALL / ADD TO HOME SCREEN MODAL */}
      {showPwaModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowPwaModal(false);
          }}
        >
          <div className="w-full max-w-md fl-card bg-white dark:bg-[#141418] p-6 relative animate-panel-enter space-y-5">
            <button
              type="button"
              onClick={() => setShowPwaModal(false)}
              aria-label="Close install guide"
              className="absolute top-4 right-4 w-9 h-9 rounded-full fl-nested flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3">
              <BrandLogo variant="iconOnly" size="md" />
              <div>
                <h3 id="pwa-guide-title" className="text-lg font-extrabold text-zinc-950 dark:text-white">
                  Add FrameLog to Home Screen
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Full-screen app experience in 1 tap
                </p>
              </div>
            </div>

            <div className="space-y-2.5 text-sm text-zinc-700 dark:text-zinc-300">
              {isInstalled ? (
                <div className="p-3.5 rounded-2xl fl-nested space-y-1.5">
                  <p className="font-semibold text-zinc-950 dark:text-white flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#7A8700] dark:text-[#E5F73B]" aria-hidden="true" />
                    <span>Installed on Your Device</span>
                  </p>
                  <p className="text-xs leading-relaxed">
                    FrameLog is already running as a standalone app. Tap below to open your workspace.
                  </p>
                </div>
              ) : isIOS ? (
                <div className="p-3.5 rounded-2xl fl-nested space-y-1.5">
                  <p className="font-semibold text-zinc-950 dark:text-white flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#7A8700] dark:text-[#E5F73B]" aria-hidden="true" />
                    <span>Safari on iPhone / iPad</span>
                  </p>
                  <p className="text-xs leading-relaxed">
                    Tap the <strong>Share</strong> icon in Safari, scroll down, and tap{' '}
                    <strong>Add to Home Screen</strong>.
                  </p>
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl fl-nested space-y-1.5">
                  <p className="font-semibold text-zinc-950 dark:text-white flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#7A8700] dark:text-[#E5F73B]" aria-hidden="true" />
                    <span>Chrome, Edge, or Brave</span>
                  </p>
                  <p className="text-xs leading-relaxed">
                    Open your browser menu (<strong>⋮</strong>) or address bar install icon and choose{' '}
                    <strong>Install App</strong> or <strong>Add to Home Screen</strong>.
                  </p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setShowPwaModal(false);
                onLaunchApp();
              }}
              className="w-full h-12 rounded-full bg-[#E5F73B] hover:bg-[#D8EB2B] text-[#09090B] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>Launch App Now</span>
              <ArrowRight className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
