import React, { useEffect, useState } from 'react';
import { BrandLogo } from './BrandLogo';

interface AppSplashLoaderProps {
  onComplete: () => void;
}

const EPISODE_STRIPS: Array<{ left: string; right: string; highlight?: boolean }> = [
  { left: 'EP 01', right: '02:15' },
  { left: 'EP 02', right: '04:30' },
  { left: 'KUKUFM', right: 'LOGGED', highlight: true },
  { left: 'EP 03', right: '03:45' },
  { left: 'EP 04', right: '06:10' },
  { left: 'STORY TV', right: 'READY', highlight: true },
  { left: 'EP 05', right: '05:20' },
  { left: 'POCKET FM', right: 'TRACKED', highlight: true },
];

export const AppSplashLoader: React.FC<AppSplashLoaderProps> = ({ onComplete }) => {
  const [phase, setPhase] = useState<'reel' | 'lock' | 'exit'>('reel');

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setPhase('lock');
      const done = window.setTimeout(onComplete, 450);
      return () => window.clearTimeout(done);
    }

    const lockTimer = window.setTimeout(() => setPhase('lock'), 980);
    const exitTimer = window.setTimeout(() => setPhase('exit'), 1480);
    const finishTimer = window.setTimeout(onComplete, 1680);

    return () => {
      window.clearTimeout(lockTimer);
      window.clearTimeout(exitTimer);
      window.clearTimeout(finishTimer);
    };
  }, [onComplete]);

  return (
    <div
      role="status"
      aria-label="Loading FrameLog"
      onClick={onComplete}
      className={`fixed inset-0 z-50 bg-[#08080A] text-white flex flex-col items-center justify-center px-6 cursor-pointer transition-opacity duration-200 ${
        phase === 'exit' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% -12%, rgba(229, 247, 59, 0.16), rgba(229, 247, 59, 0.03) 38%, transparent 68%)',
      }}
    >
      {/* Phase 1: Episode Reel Scroll (0.0s - 1.0s) */}
      <div
        className={`w-full max-w-[300px] transition-all duration-300 ${
          phase === 'reel'
            ? 'opacity-100 scale-100'
            : 'opacity-0 scale-95 pointer-events-none absolute'
        }`}
      >
        <div
          className="relative h-[168px] overflow-hidden"
          style={{
            maskImage:
              'linear-gradient(to bottom, transparent 0%, black 22%, black 78%, transparent 100%)',
            WebkitMaskImage:
              'linear-gradient(to bottom, transparent 0%, black 22%, black 78%, transparent 100%)',
          }}
        >
          <div className="animate-reel-scroll space-y-2.5 py-4">
            {EPISODE_STRIPS.map((strip, idx) => (
              <div
                key={`${strip.left}-${idx}`}
                className="h-10 px-4 rounded-2xl bg-[#151519] border border-white/[0.08] flex items-center justify-between font-mono text-xs tabular-nums"
              >
                <span className="font-semibold text-zinc-300 tracking-wide">{strip.left}</span>
                <span className="text-zinc-600" aria-hidden="true">
                  •
                </span>
                <span
                  className={
                    strip.highlight
                      ? 'font-bold text-[#E5F73B]'
                      : 'font-bold text-white'
                  }
                >
                  {strip.right}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Fast thin #E5F73B progress sweep */}
        <div className="mt-5 h-[2px] w-full rounded-full bg-white/[0.08] overflow-hidden">
          <div className="h-full w-full bg-[#E5F73B] animate-splash-sweep" />
        </div>
      </div>

      {/* Phase 2: Brand Logo Lock-In (1.0s - 1.6s) */}
      {phase !== 'reel' && (
        <div className="relative flex flex-col items-center justify-center">
          <div className="relative flex items-center justify-center">
            <span
              aria-hidden="true"
              className="animate-splash-ring absolute w-24 h-24 rounded-[26px] border-2 border-[#E5F73B]/70"
            />
            <div className="animate-splash-logo">
              <BrandLogo variant="iconOnly" size="xl" />
            </div>
          </div>
          <span className="mt-4 text-xl font-extrabold tracking-[-0.03em] text-white animate-panel-enter">
            Frame<span className="text-[#E5F73B]">Log</span>
          </span>
        </div>
      )}

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onComplete();
        }}
        className="absolute bottom-7 text-xs font-medium text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer"
      >
        Skip intro
      </button>
    </div>
  );
};
