import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronRight, RotateCw } from 'lucide-react';
import {
  CREATOR_TIERS,
  formatMinutesLabel,
  getCreatorTierDetails,
  type CreatorTierFinish,
  type CreatorTierId,
} from '../utils/creatorTier';
import { useMotionPreference } from '../hooks/useMotionPreference';
import { BottomSheet } from './BottomSheet';

interface CreatorTierBadge3DProps {
  tierName: string;
  totalLoggedSeconds: number;
  unlockedCount: number;
  totalBadgesCount: number;
}

const MAX_INLINE_TILT = 10;
const MAX_INSPECT_TILT_X = 30;
const INERTIA_FRICTION = 0.94;
const MIN_VELOCITY = 0.04;
const PLAQUE_RIM_Z = [-4, -2, 0, 2, 4] as const;

const TierCrestSvg: React.FC<{
  tierId: CreatorTierId;
  className?: string;
  size?: number;
}> = ({ tierId, className = '', size = 18 }) => {
  switch (tierId) {
    case 'rookie-cutter':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M4.5 5.5L19.5 5.5L21 9.5L21 14.5L19.5 18.5L4.5 18.5L3 14.5L3 9.5Z"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M9.5 8.5L14.5 12L9.5 15.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line
            x1="15.5"
            y1="8.5"
            x2="15.5"
            y2="15.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'rising-creator':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <polygon
            points="12,2.5 21,12 12,21.5 3,12"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M8.5 14L12 10.5L15.5 14"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M9.5 10L12 7.5L14.5 10"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.7"
          />
        </svg>
      );
    case 'episodic-pro':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <polygon
            points="12,2.2 20.5,7.1 20.5,16.9 12,21.8 3.5,16.9 3.5,7.1"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="1.7" />
          <line x1="12" y1="5.2" x2="12" y2="7.8" stroke="currentColor" strokeWidth="1.5" />
          <line x1="12" y1="16.2" x2="12" y2="18.8" stroke="currentColor" strokeWidth="1.5" />
          <line x1="5.6" y1="12" x2="7.8" y2="12" stroke="currentColor" strokeWidth="1.5" />
          <line x1="16.2" y1="12" x2="18.4" y2="12" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="12" cy="12" r="1.4" fill="currentColor" />
        </svg>
      );
    case 'master-producer':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M3.5 17.5L5 7.5L9.5 11.5L12 5.5L14.5 11.5L19 7.5L20.5 17.5Z"
            stroke="currentColor"
            strokeWidth="1.85"
            strokeLinejoin="round"
          />
          <line
            x1="5"
            y1="20"
            x2="19"
            y2="20"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="12" cy="14" r="1.35" fill="currentColor" />
        </svg>
      );
    case 'studio-legend':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <polygon
            points="12,2 19.2,4.8 22,12 19.2,19.2 12,22 4.8,19.2 2,12 4.8,4.8"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <polygon
            points="12,5.8 14.1,9.9 18.6,12 14.1,14.1 12,18.2 9.9,14.1 5.4,12 9.9,9.9"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="1.7" fill="currentColor" />
        </svg>
      );
  }
};

function getInlinePlateClasses(finish: CreatorTierFinish): {
  plate: string;
  innerRing: string;
  emblem: string;
  label: string;
  code: string;
  dot: string;
  sheen: string;
  bezel: string;
} {
  if (finish === 'early') {
    return {
      plate:
        'bg-gradient-to-b from-[#EEF0F4] to-[#DCE1EA] dark:from-[#2C303A] dark:to-[#1B1E25] border border-[#A4ACB9] dark:border-[#4D5363] shadow-[0_2px_0_#9AA2B0,0_4px_0_#747C8B,inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_2px_0_#13151B,0_4px_0_#090A0E,inset_0_1px_0_rgba(255,255,255,0.16)]',
      innerRing: 'border-black/[0.06] dark:border-white/[0.07]',
      emblem: 'text-[#4B5360] dark:text-[#C5CBD6]',
      label: 'text-zinc-900 dark:text-zinc-100',
      code: 'bg-zinc-900/10 dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-300',
      dot: 'bg-[#5F6E00] dark:bg-[#E5F73B]',
      sheen:
        'bg-gradient-to-r from-transparent via-white/55 dark:via-white/25 to-transparent',
      bezel:
        'bg-gradient-to-r from-transparent via-white/95 dark:via-white/55 to-transparent',
    };
  }

  if (finish === 'mid') {
    return {
      plate:
        'bg-gradient-to-b from-[#252730] to-[#13141A] border border-[#5F6E00]/80 dark:border-[#E5F73B]/75 shadow-[0_2px_0_#3A4300,0_4px_0_#0A0B0E,inset_0_1px_0_rgba(229,247,59,0.45)] dark:shadow-[0_2px_0_#1B1E10,0_4px_0_#070709,inset_0_1px_0_rgba(229,247,59,0.5)]',
      innerRing: 'border-[#E5F73B]/20',
      emblem: 'text-[#E5F73B]',
      label: 'text-white',
      code: 'bg-[#E5F73B]/15 text-[#E5F73B] border border-[#E5F73B]/35',
      dot: 'bg-[#E5F73B]',
      sheen: 'bg-gradient-to-r from-transparent via-white/28 to-transparent',
      bezel: 'bg-gradient-to-r from-transparent via-[#E5F73B]/90 to-transparent',
    };
  }

  // top: Master Producer & Studio Legend
  return {
    plate:
      'bg-gradient-to-b from-[#1D1F27] via-[#121318] to-[#0A0B0E] border border-[#5F6E00] dark:border-[#E5F73B] shadow-[0_2px_0_#3D4700,0_4px_0_#060608,inset_0_1px_0_rgba(229,247,59,0.65)] dark:shadow-[0_2px_0_#434B12,0_4px_0_#050507,inset_0_1px_0_rgba(229,247,59,0.7)]',
    innerRing: 'border-[#E5F73B]/45',
    emblem: 'text-[#E5F73B]',
    label: 'text-[#E5F73B]',
    code: 'bg-[#E5F73B] text-[#09090B]',
    dot: 'bg-[#E5F73B]',
    sheen: 'bg-gradient-to-r from-transparent via-[#E5F73B]/35 to-transparent',
    bezel: 'bg-gradient-to-r from-transparent via-[#E5F73B] to-transparent',
  };
}

export const CreatorTierBadge3D: React.FC<CreatorTierBadge3DProps> = ({
  tierName,
  totalLoggedSeconds,
  unlockedCount,
  totalBadgesCount,
}) => {
  const { isReducedMotion } = useMotionPreference();
  const [inspectOpen, setInspectOpen] = useState(false);
  const [staticShowBack, setStaticShowBack] = useState(false);

  const inlinePlateRef = useRef<HTMLDivElement | null>(null);
  const plaque3DRef = useRef<HTMLDivElement | null>(null);
  const inspectSheenRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const rotRef = useRef({
    rx: -5,
    ry: 14,
    vx: 0,
    vy: 0,
    dragging: false,
    pointerId: null as number | null,
    lastX: 0,
    lastY: 0,
  });

  const details = useMemo(
    () => getCreatorTierDetails(tierName, totalLoggedSeconds),
    [tierName, totalLoggedSeconds]
  );

  const styles = useMemo(
    () => getInlinePlateClasses(details.current.finish),
    [details.current.finish]
  );

  // Subtle interactive 3D micro-tilt on inline nameplate
  const handleInlinePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (isReducedMotion || !inlinePlateRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    const rotY = nx * (MAX_INLINE_TILT * 2);
    const rotX = -ny * (MAX_INLINE_TILT * 1.6);
    inlinePlateRef.current.style.transform = `rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)`;
  };

  const resetInlineTilt = () => {
    if (!inlinePlateRef.current) return;
    inlinePlateRef.current.style.transform = 'rotateX(0deg) rotateY(0deg)';
  };

  // 360° Inspect Plaque Physics (same GPU-only pattern as BadgeInspectSheet)
  const stopInertia = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const applyPlaqueTransform = useCallback((rx: number, ry: number) => {
    const plaque = plaque3DRef.current;
    if (plaque) {
      plaque.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    }
    const sheen = inspectSheenRef.current;
    if (sheen) {
      const normalized = (((ry % 360) + 360) % 360) / 360;
      const shiftX = (normalized - 0.5) * 160;
      sheen.style.transform = `translate3d(${shiftX.toFixed(1)}%, 0, 0) skewX(-24deg)`;
    }
  }, []);

  useEffect(() => {
    stopInertia();
    setStaticShowBack(false);
    if (!inspectOpen) return;

    if (isReducedMotion) {
      rotRef.current = {
        rx: 0,
        ry: 0,
        vx: 0,
        vy: 0,
        dragging: false,
        pointerId: null,
        lastX: 0,
        lastY: 0,
      };
      applyPlaqueTransform(0, 0);
      return;
    }

    rotRef.current = {
      rx: -5,
      ry: 14,
      vx: 0,
      vy: 0,
      dragging: false,
      pointerId: null,
      lastX: 0,
      lastY: 0,
    };
    applyPlaqueTransform(-5, 14);

    return () => {
      stopInertia();
    };
  }, [inspectOpen, isReducedMotion, applyPlaqueTransform, stopInertia]);

  useEffect(() => {
    if (!isReducedMotion || !inspectOpen) return;
    applyPlaqueTransform(0, staticShowBack ? 180 : 0);
  }, [staticShowBack, isReducedMotion, inspectOpen, applyPlaqueTransform]);

  const startInertiaLoop = useCallback(() => {
    stopInertia();
    const tick = () => {
      const state = rotRef.current;
      if (state.dragging) {
        rafRef.current = null;
        return;
      }

      state.ry += state.vy;
      state.rx = Math.max(
        -MAX_INSPECT_TILT_X,
        Math.min(MAX_INSPECT_TILT_X, state.rx + state.vx)
      );
      state.vy *= INERTIA_FRICTION;
      state.vx *= INERTIA_FRICTION;

      if (Math.abs(state.vx) < 0.08) {
        state.rx += (0 - state.rx) * 0.06;
      }

      applyPlaqueTransform(state.rx, state.ry);

      if (
        Math.abs(state.vy) > MIN_VELOCITY ||
        Math.abs(state.vx) > MIN_VELOCITY ||
        Math.abs(state.rx) > 0.25
      ) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };
    rafRef.current = window.requestAnimationFrame(tick);
  }, [applyPlaqueTransform, stopInertia]);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (isReducedMotion) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    stopInertia();
    const state = rotRef.current;
    state.dragging = true;
    state.pointerId = e.pointerId;
    state.lastX = e.clientX;
    state.lastY = e.clientY;
    state.vx = 0;
    state.vy = 0;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic environments
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (isReducedMotion) return;
    const state = rotRef.current;
    if (!state.dragging || state.pointerId !== e.pointerId) return;

    const dx = e.clientX - state.lastX;
    const dy = e.clientY - state.lastY;
    state.lastX = e.clientX;
    state.lastY = e.clientY;

    const deltaY = dx * 0.85;
    const deltaX = -dy * 0.42;
    state.ry += deltaY;
    state.rx = Math.max(
      -MAX_INSPECT_TILT_X,
      Math.min(MAX_INSPECT_TILT_X, state.rx + deltaX)
    );
    state.vy = deltaY;
    state.vx = deltaX;

    applyPlaqueTransform(state.rx, state.ry);
  };

  const handleStagePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (isReducedMotion) return;
    const state = rotRef.current;
    if (!state.dragging || state.pointerId !== e.pointerId) return;

    state.dragging = false;
    state.pointerId = null;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    startInertiaLoop();
  };

  const handleQuickSpin = () => {
    if (isReducedMotion) {
      setStaticShowBack((prev) => !prev);
      return;
    }
    const state = rotRef.current;
    state.vy = 22;
    state.vx = 0;
    startInertiaLoop();
  };

  const rimColor =
    details.current.finish === 'early'
      ? 'bg-[#6F7785] dark:bg-[#191C24] border-[#525866] dark:border-[#343946]'
      : details.current.finish === 'mid'
      ? 'bg-[#21241B] border-[#5F6E00]/60 dark:border-[#E5F73B]/45'
      : 'bg-[#262B12] border-[#5F6E00] dark:border-[#E5F73B]/70';

  return (
    <>
      {/* Tactile 3D Machined Creator Tier Nameplate (Positioned cleanly below creator's name) */}
      <button
        type="button"
        data-testid="creator-tier-badge-3d"
        onClick={() => setInspectOpen(true)}
        onPointerMove={handleInlinePointerMove}
        onPointerLeave={resetInlineTilt}
        onPointerCancel={resetInlineTilt}
        aria-label={`Creator Tier: ${details.current.name}. Tap to inspect tier crest and progression.`}
        style={{ perspective: '700px' }}
        className="tier-badge-host group inline-flex items-center text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5F6E00] dark:focus-visible:ring-[#E5F73B] rounded-[13px] cursor-pointer active:translate-y-[1px] transition-transform duration-150"
      >
        <div
          ref={inlinePlateRef}
          style={{
            transformStyle: 'preserve-3d',
            transition: isReducedMotion
              ? 'none'
              : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
            willChange: isReducedMotion ? 'auto' : 'transform',
          }}
          className={`relative overflow-hidden inline-flex items-center gap-2 pl-2.5 pr-2 py-1.5 rounded-[12px] ${styles.plate}`}
        >
          {/* Inner precision hairline bezel (double-bezel look on top tiers) */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-[2px] rounded-[9px] border ${styles.innerRing}`}
          />

          {/* Top 1px Specular Chamfer Trace (strictly clipped inside plate) */}
          {!isReducedMotion && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 right-0 h-[1px] overflow-hidden"
            >
              <span className={`tier-bezel-line block w-[45%] h-full ${styles.bezel}`} />
            </span>
          )}

          {/* Diagonal Clipped Metallic Sheen Sweep */}
          {!isReducedMotion && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-[12px]"
            >
              <span
                className={`tier-sheen-bar block w-[34%] h-[180%] -mt-[25%] ${styles.sheen}`}
              />
            </span>
          )}

          {/* Tier-specific machined geometric SVG emblem */}
          <span className="relative z-[1] flex items-center justify-center shrink-0">
            <TierCrestSvg
              tierId={details.current.id}
              size={16}
              className={styles.emblem}
            />
          </span>

          {/* Crisp Tier Name + Volt indicator dot */}
          <span className="relative z-[1] inline-flex items-center gap-1.5 min-w-0">
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${styles.dot}`}
              aria-hidden="true"
            />
            <span
              className={`font-mono text-[11px] font-extrabold uppercase tracking-[0.11em] leading-none whitespace-nowrap ${styles.label}`}
            >
              {details.current.name}
            </span>
          </span>

          {/* Precision Rank Code + Inspect Cue */}
          <span className="relative z-[1] inline-flex items-center gap-0.5 shrink-0">
            <span
              className={`px-1.5 py-0.5 rounded-[5px] font-mono text-[9px] font-extrabold leading-none tracking-wider ${styles.code}`}
            >
              {details.current.shortCode}
            </span>
            <ChevronRight
              className={`w-3 h-3 opacity-65 group-hover:opacity-100 transition-opacity ${styles.emblem}`}
              aria-hidden="true"
            />
          </span>
        </div>
      </button>

      {/* Tap Inspect BottomSheet — Enlarged 360°-Spinnable 3D Tier Crest */}
      <BottomSheet
        isOpen={inspectOpen}
        onClose={() => setInspectOpen(false)}
        title={details.current.name}
        subtitle={`Creator Tier ${details.current.shortCode} · Machined Crest`}
        maxWidthClass="md:max-w-md"
        zIndexClass="z-[60]"
        noBackdropBlur
        testId="tier-inspect-sheet"
      >
        <div className="space-y-4">
          {/* 360° Interactive 3D Machined Plaque Stage */}
          <div className="rounded-[24px] fl-nested py-7 px-4 flex flex-col items-center justify-center gap-4">
            <div
              data-testid="tier-3d-stage"
              data-no-swipe="true"
              data-no-sheet-drag="true"
              onTouchStart={(e) => e.stopPropagation()}
              onTouchMove={(e) => e.stopPropagation()}
              onTouchEnd={(e) => e.stopPropagation()}
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerEnd}
              onPointerCancel={handleStagePointerEnd}
              style={{
                perspective: '900px',
                touchAction: 'none',
              }}
              className={`w-full max-w-[260px] h-[146px] flex items-center justify-center select-none ${
                isReducedMotion
                  ? 'cursor-default'
                  : 'cursor-grab active:cursor-grabbing'
              }`}
            >
              <div
                ref={plaque3DRef}
                data-testid="tier-3d-plaque"
                style={{
                  width: 236,
                  height: 118,
                  position: 'relative',
                  transformStyle: 'preserve-3d',
                  willChange: isReducedMotion ? 'auto' : 'transform',
                }}
              >
                {/* Stacked Machined Titanium/Obsidian Rim Slices */}
                {PLAQUE_RIM_Z.map((z) => (
                  <div
                    key={z}
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      inset: 0,
                      transform: `translateZ(${z}px)`,
                      pointerEvents: 'none',
                    }}
                    className={`rounded-[20px] border ${rimColor}`}
                  />
                ))}

                {/* Front Machined Crest Face */}
                <div
                  data-testid="tier-3d-front"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    transform: 'translateZ(6px)',
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                  }}
                  className={`rounded-[20px] overflow-hidden px-4 py-3.5 flex flex-col justify-between ${styles.plate}`}
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-[5px] rounded-[15px] border ${styles.innerRing}`}
                  />

                  {/* Dynamic Tilt Specular Sheen */}
                  {!isReducedMotion && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 overflow-hidden rounded-[20px]"
                    >
                      <div
                        ref={inspectSheenRef}
                        className="absolute inset-y-[-20%] left-0 w-[44%] bg-gradient-to-r from-transparent via-white/25 to-transparent"
                        style={{ transform: 'translate3d(0%, 0, 0) skewX(-24deg)' }}
                      />
                    </div>
                  )}

                  <div className="relative z-[1] flex items-center justify-between">
                    <span className="font-mono text-[9px] font-extrabold uppercase tracking-[0.2em] opacity-70 text-zinc-700 dark:text-zinc-300">
                      FRAMELOG CREST
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md font-mono text-[9px] font-extrabold tracking-widest ${styles.code}`}
                    >
                      {details.current.shortCode} · TIER {details.current.rank}/5
                    </span>
                  </div>

                  <div className="relative z-[1] flex items-center gap-3">
                    <div className="w-11 h-11 rounded-[12px] bg-black/15 dark:bg-black/45 border border-black/10 dark:border-white/10 flex items-center justify-center shrink-0">
                      <TierCrestSvg
                        tierId={details.current.id}
                        size={26}
                        className={styles.emblem}
                      />
                    </div>
                    <div className="min-w-0">
                      <p
                        className={`font-mono text-sm font-extrabold uppercase tracking-[0.12em] truncate ${styles.label}`}
                      >
                        {details.current.name}
                      </p>
                      <p className="font-mono text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 tabular-nums mt-0.5">
                        {formatMinutesLabel(details.currentMinutes)} logged ·{' '}
                        {unlockedCount}/{totalBadgesCount} badges
                      </p>
                    </div>
                  </div>
                </div>

                {/* Etched Backplate Face */}
                <div
                  data-testid="tier-3d-back"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    transform: 'rotateY(180deg) translateZ(6px)',
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                  }}
                  className="rounded-[20px] overflow-hidden px-4 py-3.5 bg-gradient-to-b from-[#20222A] to-[#101116] border border-[#4E5363] flex flex-col justify-between text-center"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-[5px] rounded-[15px] border border-white/10"
                  />
                  <p className="relative z-[1] font-mono text-[9px] font-extrabold uppercase tracking-[0.24em] text-[#E5F73B]">
                    FRAMELOG STUDIO HARDWARE
                  </p>
                  <div className="relative z-[1] space-y-0.5">
                    <p className="font-mono text-xs font-extrabold text-white tabular-nums">
                      {details.currentMinutes} MINUTES VERIFIED
                    </p>
                    <p className="font-mono text-[10px] font-semibold text-zinc-400">
                      {details.isMaxTier
                        ? 'APEX STUDIO RANK ACHIEVED'
                        : `${details.minutesToNextTier}m TO ${details.next?.name.toUpperCase()}`}
                    </p>
                  </div>
                  <p className="relative z-[1] font-mono text-[9px] font-bold tracking-[0.18em] text-zinc-500">
                    SERIES {details.current.shortCode} · IST SYNCED
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                data-testid="tier-spin-btn"
                onClick={handleQuickSpin}
                className="h-8 px-3.5 rounded-full bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/15 inline-flex items-center gap-1.5 text-[11px] font-bold text-zinc-900 dark:text-white hover:border-[#5F6E00] dark:hover:border-[#E5F73B]/60 transition-colors cursor-pointer"
              >
                <RotateCw
                  className="w-3.5 h-3.5 text-[#5F6E00] dark:text-[#E5F73B]"
                  aria-hidden="true"
                />
                <span>
                  {isReducedMotion
                    ? staticShowBack
                      ? 'Show Front'
                      : 'Flip to Back'
                    : 'Spin 360°'}
                </span>
              </button>
              {!isReducedMotion && (
                <span className="font-mono text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
                  or drag crest
                </span>
              )}
            </div>
          </div>

          {/* Progression Metrics Card */}
          <div className="rounded-[20px] p-4 bg-zinc-50 dark:bg-[#1A1A20] border border-zinc-200/80 dark:border-white/[0.08] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
                  Total Logged Runtime
                </p>
                <p
                  data-testid="tier-inspect-minutes"
                  className="font-mono text-lg font-extrabold text-zinc-900 dark:text-white tabular-nums"
                >
                  {details.currentMinutes} min{' '}
                  <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                    ({formatMinutesLabel(details.currentMinutes)})
                  </span>
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#111114] dark:bg-[#E5F73B] text-[#E5F73B] dark:text-[#09090B] font-mono text-[10px] font-extrabold uppercase tracking-wider shrink-0">
                {details.isMaxTier ? 'MAX TIER' : `${details.progressPercent}%`}
              </span>
            </div>

            <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300 leading-relaxed">
              {details.current.tagline}
            </p>

            {/* Next Tier Countdown & Progress Track */}
            <div className="space-y-1.5 pt-0.5">
              <div className="flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
                <span
                  data-testid="tier-next-unlock-copy"
                  className="font-bold text-[#5F6E00] dark:text-[#E5F73B]"
                >
                  {details.isMaxTier
                    ? 'Top Creator Tier unlocked'
                    : `${details.minutesToNextTier} min left to unlock ${details.next?.name}`}
                </span>
                {details.next && (
                  <span className="text-zinc-500 dark:text-zinc-400 font-semibold">
                    {details.next.minMinutes}m goal
                  </span>
                )}
              </div>
              <div className="h-2 w-full rounded-full hatched-track bg-zinc-200/80 dark:bg-white/[0.06] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#5F6E00] dark:bg-[#E5F73B] transition-all duration-300"
                  style={{
                    width: `${
                      details.progressPercent > 0
                        ? Math.max(4, details.progressPercent)
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* 5-Tier Creator Ladder */}
          <div className="space-y-1.5">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500 dark:text-zinc-400 px-1">
              Creator Tier Ladder
            </p>
            <div className="rounded-[20px] border border-zinc-200/80 dark:border-white/[0.08] overflow-hidden divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
              {CREATOR_TIERS.map((tier) => {
                const isCurrent = tier.id === details.current.id;
                const isReached = tier.rank <= details.current.rank;
                return (
                  <div
                    key={tier.id}
                    className={`px-3.5 py-2.5 flex items-center justify-between gap-2 ${
                      isCurrent
                        ? 'bg-[#E5F73B]/15 dark:bg-[#E5F73B]/10'
                        : 'bg-white dark:bg-[#141418]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                          isCurrent
                            ? 'bg-[#111114] dark:bg-[#E5F73B] text-[#E5F73B] dark:text-[#09090B]'
                            : isReached
                            ? 'bg-zinc-200 dark:bg-white/[0.08] text-zinc-900 dark:text-white'
                            : 'bg-zinc-100 dark:bg-white/[0.04] text-zinc-400 dark:text-zinc-500'
                        }`}
                      >
                        <TierCrestSvg tierId={tier.id} size={15} />
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`text-xs font-bold truncate ${
                            isCurrent
                              ? 'text-zinc-950 dark:text-white'
                              : isReached
                              ? 'text-zinc-800 dark:text-zinc-200'
                              : 'text-zinc-500 dark:text-zinc-400'
                          }`}
                        >
                          {tier.name}
                        </p>
                        <p className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                          {tier.minMinutes === 0
                            ? 'Starting tier'
                            : `${tier.minMinutes}m runtime or ${tier.minBadges} badges`}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isCurrent ? (
                        <span className="px-2 py-0.5 rounded-full bg-[#111114] dark:bg-[#E5F73B] text-[#E5F73B] dark:text-[#09090B] font-mono text-[9px] font-extrabold uppercase tracking-wider">
                          CURRENT
                        </span>
                      ) : isReached ? (
                        <span className="w-5 h-5 rounded-full bg-[#5F6E00]/15 dark:bg-[#E5F73B]/15 text-[#5F6E00] dark:text-[#E5F73B] flex items-center justify-center">
                          <Check className="w-3 h-3" aria-hidden="true" />
                        </span>
                      ) : (
                        <span className="font-mono text-[10px] font-bold text-zinc-400 dark:text-zinc-500">
                          {tier.shortCode}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </BottomSheet>
    </>
  );
};
