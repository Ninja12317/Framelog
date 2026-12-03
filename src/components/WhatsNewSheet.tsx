import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, ChevronLeft } from 'lucide-react';
import {
  APP_VERSION_TAG,
  RELEASE_SLIDES,
  type ReleaseSlide,
  type ReleaseSlideAction,
} from '../constants/releaseNotes';
import { useMotionPreference } from '../hooks/useMotionPreference';
import { BottomSheet } from './BottomSheet';
import { BadgeEmblem } from './BadgeEmblem';

interface WhatsNewSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onAction: (action: ReleaseSlideAction) => void;
}

const SWIPE_THRESHOLD_PX = 42;

const SlideVisualPreview: React.FC<{ kind: ReleaseSlide['visualKind'] }> = ({ kind }) => {
  if (kind === 'fast-input') {
    return (
      <div className="relative w-full h-[142px] rounded-[20px] fl-nested overflow-hidden px-4 py-3.5 flex flex-col justify-between">
        {/* Top hardware spec bar */}
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#111114] dark:bg-[#0D0E12] border border-zinc-800 dark:border-white/10 font-mono text-[10px] font-bold text-[#E5F73B] tracking-wider">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E5F73B]" aria-hidden="true" />
            LOCAL MP4 · 0 MB UP
          </span>
          <span className="font-mono text-[11px] font-extrabold text-zinc-900 dark:text-white tabular-nums">
            04:12
          </span>
        </div>

        {/* Center precision studio waveform + tap pad readout */}
        <div className="grid grid-cols-[1fr_auto] items-center gap-3">
          <div className="h-[58px] rounded-2xl bg-white dark:bg-[#131419] border border-zinc-200 dark:border-white/10 px-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 h-8" aria-hidden="true">
              {[38, 64, 92, 52, 82, 100, 60, 44, 76, 48, 30].map((heightPct, idx) => (
                <span
                  key={idx}
                  className={`w-[3px] rounded-full ${
                    idx >= 2 && idx <= 6
                      ? 'bg-[#5F6E00] dark:bg-[#E5F73B]'
                      : 'bg-zinc-300 dark:bg-zinc-700'
                  }`}
                  style={{ height: `${Math.round((heightPct / 100) * 26)}px` }}
                />
              ))}
            </div>
            <div className="text-right">
              <p className="font-mono text-[9px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
                HOLD TO SPEAK
              </p>
              <p className="font-mono text-[11px] font-extrabold text-zinc-900 dark:text-white">
                Ep 15 · 04:12
              </p>
            </div>
          </div>

          {/* Tactile Tap Pad Mini Key */}
          <div className="w-[68px] h-[58px] rounded-2xl bg-[#111114] dark:bg-[#101116] border border-zinc-700/80 dark:border-[#E5F73B]/45 p-2 flex flex-col justify-between">
            <div className="grid grid-cols-3 gap-1" aria-hidden="true">
              {Array.from({ length: 6 }).map((_, i) => (
                <span
                  key={i}
                  className={`h-2 rounded-[3px] ${
                    i === 4 ? 'bg-[#E5F73B]' : 'bg-zinc-700/90'
                  }`}
                />
              ))}
            </div>
            <span className="font-mono text-[8px] font-extrabold uppercase tracking-wider text-[#E5F73B] text-center">
              TAP PAD
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (kind === 'wallet') {
    return (
      <div className="relative w-full h-[142px] rounded-[20px] fl-nested overflow-hidden px-4 py-3.5 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center rounded-lg bg-white dark:bg-[#131419] border border-zinc-200 dark:border-white/10 p-0.5 font-mono text-[9px] font-bold">
            <span className="px-2 py-0.5 rounded-md bg-[#111114] dark:bg-[#E5F73B] text-[#E5F73B] dark:text-[#09090B]">
              /MIN
            </span>
            <span className="px-2 py-0.5 text-zinc-500 dark:text-zinc-400">/SEC</span>
            <span className="px-2 py-0.5 text-zinc-500 dark:text-zinc-400">/EP</span>
          </div>
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            INV-204
          </span>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#131419] border border-zinc-200 dark:border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[9px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
              CYCLE PAYOUT
            </p>
            <p className="font-mono text-xl font-extrabold text-zinc-900 dark:text-white tabular-nums tracking-tight leading-tight">
              ₹14,800
            </p>
          </div>
          <div className="flex items-center gap-1.5 font-mono text-[9px] font-extrabold uppercase tracking-wider">
            <span className="px-2 py-1 rounded-md bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-200">
              PDF
            </span>
            <span className="px-2 py-1 rounded-md bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-200">
              XLS
            </span>
            <span className="px-2 py-1 rounded-md bg-[#111114] dark:bg-[#E5F73B] text-[#E5F73B] dark:text-[#09090B]">
              WA
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (kind === 'medallions') {
    return (
      <div className="relative w-full h-[142px] rounded-[20px] fl-nested overflow-hidden px-4 py-3 flex items-center justify-center gap-3.5">
        <div className="opacity-90 scale-95">
          <BadgeEmblem
            badgeId="daily-sprinter"
            unlocked
            progressPercent={100}
            size={56}
            animateOnMount={false}
            disableSheen
          />
        </div>
        <div className="relative">
          <BadgeEmblem
            badgeId="monthly-legend"
            unlocked
            progressPercent={100}
            size={84}
            animateOnMount={false}
          />
          <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[#111114] dark:bg-[#E5F73B] text-[#E5F73B] dark:text-[#09090B] font-mono text-[8px] font-extrabold uppercase tracking-widest whitespace-nowrap">
            360° SPIN
          </span>
        </div>
        <div className="opacity-90 scale-95">
          <BadgeEmblem
            badgeId="seven-day-iron-streak"
            unlocked
            progressPercent={100}
            size={56}
            animateOnMount={false}
            disableSheen
          />
        </div>
      </div>
    );
  }

  // efficiency
  return (
    <div className="relative w-full h-[142px] rounded-[20px] fl-nested overflow-hidden px-4 py-3.5 flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-600 dark:text-zinc-300">
          FIRST-PASS RATE
        </span>
        <span className="px-2 py-0.5 rounded-md bg-[#111114] dark:bg-[#E5F73B] text-[#E5F73B] dark:text-[#09090B] font-mono text-[10px] font-extrabold tabular-nums">
          94% CLEAN
        </span>
      </div>

      {/* Tri-segment precision bar */}
      <div className="space-y-2">
        <div className="h-2.5 w-full rounded-full bg-zinc-200 dark:bg-white/[0.07] overflow-hidden flex gap-0.5 p-0.5">
          <div className="h-full rounded-full bg-[#5F6E00] dark:bg-[#E5F73B]" style={{ width: '78%' }} />
          <div className="h-full rounded-full bg-zinc-500 dark:bg-zinc-400" style={{ width: '14%' }} />
          <div className="h-full rounded-full bg-zinc-300 dark:bg-zinc-700" style={{ width: '8%' }} />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-white dark:bg-[#131419] border border-zinc-200 dark:border-white/10 px-2.5 py-1.5 text-center">
            <p className="font-mono text-[11px] font-extrabold text-zinc-900 dark:text-white tabular-nums">
              60 FPS
            </p>
            <p className="font-mono text-[8px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              DOCK
            </p>
          </div>
          <div className="rounded-xl bg-white dark:bg-[#131419] border border-zinc-200 dark:border-white/10 px-2.5 py-1.5 text-center">
            <p className="font-mono text-[11px] font-extrabold text-[#5F6E00] dark:text-[#E5F73B] tabular-nums">
              014→15
            </p>
            <p className="font-mono text-[8px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              ODOMETER
            </p>
          </div>
          <div className="rounded-xl bg-white dark:bg-[#131419] border border-zinc-200 dark:border-white/10 px-2.5 py-1.5 text-center">
            <p className="font-mono text-[11px] font-extrabold text-zinc-900 dark:text-white tabular-nums">
              CACHED
            </p>
            <p className="font-mono text-[8px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              OFFLINE
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export const WhatsNewSheet: React.FC<WhatsNewSheetProps> = ({
  isOpen,
  onClose,
  onAction,
}) => {
  const { isReducedMotion } = useMotionPreference();
  const [activeIndex, setActiveIndex] = useState(0);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number; axis: 'h' | 'v' | null }>({
    x: 0,
    y: 0,
    axis: null,
  });

  const totalSlides = RELEASE_SLIDES.length;
  const activeSlide = RELEASE_SLIDES[activeIndex] ?? RELEASE_SLIDES[0];
  const isLastSlide = activeIndex === totalSlides - 1;

  // Reset to first slide whenever sheet opens fresh
  useEffect(() => {
    if (isOpen) {
      setActiveIndex(0);
      setDragOffsetPx(0);
      setIsSwiping(false);
    }
  }, [isOpen]);

  const goToSlide = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(totalSlides - 1, index));
      setActiveIndex(clamped);
      setDragOffsetPx(0);
      setIsSwiping(false);
    },
    [totalSlides]
  );

  // Keyboard arrow navigation while open
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goToSlide(activeIndex + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goToSlide(activeIndex - 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, activeIndex, goToSlide]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.touches.length !== 1) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      axis: null,
    };
    setIsSwiping(false);
    setDragOffsetPx(0);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - touchStartRef.current.x;
    const dy = e.touches[0].clientY - touchStartRef.current.y;

    if (!touchStartRef.current.axis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      touchStartRef.current.axis = Math.abs(dx) >= Math.abs(dy) ? 'h' : 'v';
    }

    if (touchStartRef.current.axis !== 'h') return;

    setIsSwiping(true);
    // Gentle resistance at edges
    const atStartEdge = activeIndex === 0 && dx > 0;
    const atEndEdge = activeIndex === totalSlides - 1 && dx < 0;
    const damped = atStartEdge || atEndEdge ? dx * 0.25 : dx;
    setDragOffsetPx(isReducedMotion ? 0 : damped);
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (touchStartRef.current.axis === 'h') {
      const endX = e.changedTouches[0]?.clientX ?? touchStartRef.current.x;
      const dx = endX - touchStartRef.current.x;
      if (dx <= -SWIPE_THRESHOLD_PX && activeIndex < totalSlides - 1) {
        goToSlide(activeIndex + 1);
      } else if (dx >= SWIPE_THRESHOLD_PX && activeIndex > 0) {
        goToSlide(activeIndex - 1);
      } else {
        setDragOffsetPx(0);
        setIsSwiping(false);
      }
    } else {
      setDragOffsetPx(0);
      setIsSwiping(false);
    }
    touchStartRef.current.axis = null;
  };

  const handlePrimaryButton = () => {
    if (isLastSlide) {
      onAction('close');
      return;
    }
    setActiveIndex((prev) => Math.max(0, Math.min(totalSlides - 1, prev + 1)));
    setDragOffsetPx(0);
    setIsSwiping(false);
  };

  const handleFeatureCta = () => {
    onAction(activeSlide.action);
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="What's New in FrameLog"
      maxWidthClass="md:max-w-md"
      zIndexClass="z-[65]"
      testId="whats-new-sheet"
    >
      <div className="space-y-4">
        {/* Crisp Release Version & Counter Header Row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              data-testid="whats-new-version-pill"
              className="px-2.5 py-0.5 rounded-full bg-[#111114] dark:bg-[#E5F73B] text-[#E5F73B] dark:text-[#09090B] font-mono text-[11px] font-extrabold tracking-wide shrink-0"
            >
              {APP_VERSION_TAG}
            </span>
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500 dark:text-zinc-400 truncate">
              {activeSlide.eyebrow}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {activeIndex > 0 && (
              <button
                type="button"
                onClick={() => goToSlide(activeIndex - 1)}
                aria-label="Previous slide"
                className="w-7 h-7 rounded-full bg-zinc-100 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}
            <span
              data-testid="whats-new-counter"
              className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-white/[0.06] font-mono text-[11px] font-bold text-zinc-700 dark:text-zinc-200 tabular-nums"
            >
              {activeIndex + 1} / {totalSlides}
            </span>
          </div>
        </div>

        {/* Swipeable 4-Slide Horizontal Deck */}
        <div
          data-testid="whats-new-deck"
          data-no-swipe="true"
          data-no-sheet-drag="true"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
          className="overflow-hidden touch-pan-y select-none"
        >
          <div
            className="flex"
            style={{
              transform: `translate3d(calc(-${activeIndex * 100}% + ${dragOffsetPx}px), 0, 0)`,
              transition:
                isSwiping || isReducedMotion
                  ? 'none'
                  : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
              willChange: isReducedMotion ? 'auto' : 'transform',
            }}
          >
            {RELEASE_SLIDES.map((slide) => (
              <div key={slide.id} className="w-full shrink-0 space-y-4">
                <SlideVisualPreview kind={slide.visualKind} />

                <div className="space-y-1.5 px-0.5">
                  <h3 className="text-lg sm:text-xl font-extrabold tracking-tight text-zinc-900 dark:text-white leading-snug">
                    {slide.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] font-bold text-[#5F6E00] dark:text-[#E5F73B]">
                    {slide.subtitle}
                  </p>
                  <p className="text-xs sm:text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-300 pt-0.5">
                    {slide.body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Pagination Dots */}
        <div
          className="flex items-center justify-center gap-2 pt-1"
          role="tablist"
          aria-label="Release highlights"
        >
          {RELEASE_SLIDES.map((slide, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Slide ${idx + 1}: ${slide.title}`}
                onClick={() => goToSlide(idx)}
                className={`h-2 rounded-full cursor-pointer ${
                  isReducedMotion ? '' : 'transition-all duration-200'
                } ${
                  isActive
                    ? isReducedMotion
                      ? 'w-2.5 bg-[#5F6E00] dark:bg-[#E5F73B]'
                      : 'w-6 bg-[#5F6E00] dark:bg-[#E5F73B]'
                    : 'w-2 bg-zinc-300 dark:bg-zinc-700 hover:bg-zinc-400 dark:hover:bg-zinc-500'
                }`}
              />
            );
          })}
        </div>

        {/* Action Controls */}
        <div className="space-y-2 pt-1">
          <button
            type="button"
            data-testid="whats-new-primary-btn"
            onClick={handlePrimaryButton}
            className="w-full h-12 rounded-2xl bg-[#111114] dark:bg-[#E5F73B] text-[#E5F73B] dark:text-[#09090B] hover:opacity-95 active:scale-[0.99] font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <span>{isLastSlide ? activeSlide.ctaLabel : 'Next'}</span>
            {!isLastSlide && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
          </button>

          {!isLastSlide ? (
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                data-testid="whats-new-skip-btn"
                onClick={onClose}
                className="px-3 py-2 text-xs font-semibold text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                Skip
              </button>

              <button
                type="button"
                data-testid="whats-new-cta-btn"
                onClick={handleFeatureCta}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200 dark:border-white/10 text-xs font-bold text-zinc-900 dark:text-white hover:border-[#5F6E00] dark:hover:border-[#E5F73B]/60 transition-colors cursor-pointer"
              >
                <span>{activeSlide.ctaLabel}</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#5F6E00] dark:text-[#E5F73B]" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-center pt-0.5">
              <button
                type="button"
                data-testid="whats-new-skip-btn"
                onClick={onClose}
                className="px-3 py-1.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}
        </div>
      </div>
    </BottomSheet>
  );
};
