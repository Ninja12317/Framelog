import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Lock, RotateCw } from 'lucide-react';
import type { AchievementBadge } from '../utils/achievements';
import { useMotionPreference } from '../hooks/useMotionPreference';
import { BottomSheet } from './BottomSheet';
import {
  BADGE_PLATE_SHAPES,
  BadgeEmblem,
  HEX_INNER_PATH,
  HEX_OUTER_PATH,
} from './BadgeEmblem';

interface BadgeInspectSheetProps {
  badge: AchievementBadge | null;
  onClose: () => void;
}

const RIM_Z_OFFSETS = [-4, -2, 0, 2, 4] as const;
const MAX_TILT_X = 35;
const INERTIA_FRICTION = 0.94;
const MIN_VELOCITY = 0.04;

const CYCLE_COPY: Record<AchievementBadge['resetCycle'], string> = {
  daily: 'Resets daily at 12:00 AM IST',
  weekly: 'Resets Monday 12:00 AM IST (Mon–Sun)',
  monthly: 'Resets 1st of month at 12:00 AM IST',
  all_time: 'Permanent studio milestone',
};

function formatEarnedDate(iso: string | null): string {
  if (!iso) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export const BadgeInspectSheet: React.FC<BadgeInspectSheetProps> = ({
  badge,
  onClose,
}) => {
  const { isReducedMotion } = useMotionPreference();
  const coinRef = useRef<HTMLDivElement | null>(null);
  const sheenRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);

  // Direct mutable 3D state for 60fps zero-re-render pointer drag & flick inertia
  const rotRef = useRef({
    rx: -6,
    ry: 14,
    vx: 0,
    vy: 0,
    dragging: false,
    pointerId: null as number | null,
    lastX: 0,
    lastY: 0,
  });

  // Static flip state used ONLY when Reduce Motion is enabled
  const [staticShowBack, setStaticShowBack] = useState(false);

  const stopInertia = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const applyTransform = useCallback((rx: number, ry: number) => {
    const coin = coinRef.current;
    if (coin) {
      coin.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    }
    const sheen = sheenRef.current;
    if (sheen) {
      const normalized = (((ry % 360) + 360) % 360) / 360;
      const shiftX = (normalized - 0.5) * 140;
      const shiftY = (rx / MAX_TILT_X) * 28;
      sheen.style.transform = `translate3d(${shiftX.toFixed(1)}%, ${shiftY.toFixed(1)}%, 0) rotate(24deg)`;
    }
  }, []);

  // Reset pose cleanly whenever a new badge is inspected or motion setting changes
  useEffect(() => {
    stopInertia();
    setStaticShowBack(false);

    if (!badge) return;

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
      applyTransform(0, 0);
      return;
    }

    rotRef.current = {
      rx: -6,
      ry: 16,
      vx: 0,
      vy: 0,
      dragging: false,
      pointerId: null,
      lastX: 0,
      lastY: 0,
    };
    applyTransform(-6, 16);

    return () => {
      stopInertia();
    };
  }, [badge, isReducedMotion, applyTransform, stopInertia]);

  // Apply static front/back flip when Reduce Motion is enabled
  useEffect(() => {
    if (!isReducedMotion || !badge) return;
    applyTransform(0, staticShowBack ? 180 : 0);
  }, [staticShowBack, isReducedMotion, badge, applyTransform]);

  const startInertiaLoop = useCallback(() => {
    stopInertia();
    const tick = () => {
      const state = rotRef.current;
      if (state.dragging) {
        rafRef.current = null;
        return;
      }

      state.ry += state.vy;
      state.rx = Math.max(-MAX_TILT_X, Math.min(MAX_TILT_X, state.rx + state.vx));
      state.vy *= INERTIA_FRICTION;
      state.vx *= INERTIA_FRICTION;

      // Gently settle vertical tilt back toward a slight readable angle
      if (Math.abs(state.vx) < 0.08) {
        state.rx += (0 - state.rx) * 0.05;
      }

      applyTransform(state.rx, state.ry);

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
  }, [applyTransform, stopInertia]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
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
      // Pointer capture may be unavailable in synthetic environments
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (isReducedMotion) return;
    const state = rotRef.current;
    if (!state.dragging || state.pointerId !== e.pointerId) return;

    const dx = e.clientX - state.lastX;
    const dy = e.clientY - state.lastY;
    state.lastX = e.clientX;
    state.lastY = e.clientY;

    const deltaY = dx * 0.85;
    const deltaX = -dy * 0.48;
    state.ry += deltaY;
    state.rx = Math.max(-MAX_TILT_X, Math.min(MAX_TILT_X, state.rx + deltaX));
    state.vy = deltaY;
    state.vx = deltaX;

    applyTransform(state.rx, state.ry);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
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

  const shape = badge ? BADGE_PLATE_SHAPES[badge.id] : 'circle';
  const clipStyle: React.CSSProperties =
    shape === 'hex'
      ? { clipPath: 'polygon(50% 5%, 89% 27.5%, 89% 72.5%, 50% 95%, 11% 72.5%, 11% 27.5%)' }
      : { borderRadius: '9999px' };

  return (
    <BottomSheet
      isOpen={Boolean(badge)}
      onClose={onClose}
      title={badge?.title ?? 'Medallion Inspect'}
      subtitle={badge ? CYCLE_COPY[badge.resetCycle] : undefined}
      maxWidthClass="md:max-w-md"
      zIndexClass="z-[60]"
      noBackdropBlur
      testId="badge-inspect-sheet"
    >
      {badge && (
        <div className="space-y-5">
          {/* 360° Interactive 3D Medallion Stage */}
          <div className="rounded-[24px] fl-nested py-7 px-4 flex flex-col items-center justify-center gap-4">
            <div
              data-testid="badge-3d-stage"
              data-no-swipe="true"
              data-no-sheet-drag="true"
              onTouchStart={(e) => e.stopPropagation()}
              onTouchMove={(e) => e.stopPropagation()}
              onTouchEnd={(e) => e.stopPropagation()}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerEnd}
              onPointerCancel={handlePointerEnd}
              style={{
                perspective: '900px',
                touchAction: 'none',
              }}
              className={`w-[184px] h-[184px] flex items-center justify-center select-none ${
                isReducedMotion ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
              }`}
            >
              <div
                ref={coinRef}
                data-testid="badge-3d-coin"
                style={{
                  width: 160,
                  height: 160,
                  position: 'relative',
                  transformStyle: 'preserve-3d',
                  willChange: isReducedMotion ? 'auto' : 'transform',
                }}
              >
                {/* 5 Stacked Dark-Titanium Thickness Rim Slices */}
                {RIM_Z_OFFSETS.map((z) => (
                  <div
                    key={z}
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      inset: 0,
                      transform: `translateZ(${z}px)`,
                      pointerEvents: 'none',
                    }}
                  >
                    <svg width={160} height={160} viewBox="0 0 100 100" fill="none">
                      {shape === 'hex' ? (
                        <path
                          d={HEX_OUTER_PATH}
                          fill="var(--medallion-rim-slice)"
                          stroke="var(--medallion-rim-lo)"
                          strokeWidth="1.5"
                        />
                      ) : (
                        <circle
                          cx="50"
                          cy="50"
                          r="45"
                          fill="var(--medallion-rim-slice)"
                          stroke="var(--medallion-rim-lo)"
                          strokeWidth="1.5"
                        />
                      )}
                    </svg>
                  </div>
                ))}

                {/* Front Face */}
                <div
                  data-testid="badge-3d-front"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    transform: 'translateZ(6px)',
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                  }}
                >
                  <BadgeEmblem
                    badgeId={badge.id}
                    unlocked={badge.unlocked}
                    progressPercent={badge.progressPercent}
                    size={160}
                    animateOnMount={false}
                    disableSheen
                  />
                  {/* Dynamic Specular Sheen responding to 3D tilt angle */}
                  {!isReducedMotion && badge.unlocked && (
                    <div
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        inset: 0,
                        overflow: 'hidden',
                        pointerEvents: 'none',
                        ...clipStyle,
                      }}
                    >
                      <div
                        ref={sheenRef}
                        style={{
                          position: 'absolute',
                          inset: '-20%',
                          background:
                            'linear-gradient(105deg, transparent 32%, rgba(255,255,255,0.22) 50%, transparent 68%)',
                          transform: 'translate3d(0%, 0%, 0) rotate(24deg)',
                        }}
                      />
                    </div>
                  )}
                </div>

                {/* Etched Back Face */}
                <div
                  data-testid="badge-3d-back"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    transform: 'rotateY(180deg) translateZ(6px)',
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                  }}
                >
                  <svg width={160} height={160} viewBox="0 0 100 100" fill="none">
                    <defs>
                      <linearGradient id="fl-back-plate" x1="15%" y1="10%" x2="85%" y2="90%">
                        <stop offset="0%" stopColor="var(--medallion-back-top)" />
                        <stop offset="100%" stopColor="var(--medallion-back-bot)" />
                      </linearGradient>
                    </defs>
                    {shape === 'hex' ? (
                      <>
                        <path
                          d={HEX_OUTER_PATH}
                          fill="url(#fl-back-plate)"
                          stroke="var(--medallion-rim-hi)"
                          strokeWidth="3.4"
                          strokeLinejoin="round"
                        />
                        <path
                          d={HEX_INNER_PATH}
                          fill="none"
                          stroke="var(--medallion-inner-ring)"
                          strokeWidth="1.2"
                        />
                      </>
                    ) : (
                      <>
                        <circle
                          cx="50"
                          cy="50"
                          r="45"
                          fill="url(#fl-back-plate)"
                          stroke="var(--medallion-rim-hi)"
                          strokeWidth="3.4"
                        />
                        <circle
                          cx="50"
                          cy="50"
                          r="39.5"
                          fill="none"
                          stroke="var(--medallion-inner-ring)"
                          strokeWidth="1.2"
                        />
                      </>
                    )}
                    <text
                      x="50"
                      y="33"
                      textAnchor="middle"
                      fill="var(--medallion-back-text)"
                      fontSize="7"
                      fontWeight="800"
                      letterSpacing="2.2"
                      fontFamily="var(--font-mono)"
                    >
                      FRAMELOG
                    </text>
                    <line
                      x1="31"
                      y1="39"
                      x2="69"
                      y2="39"
                      stroke="var(--medallion-inner-ring)"
                      strokeWidth="1"
                    />
                    <text
                      x="50"
                      y="52"
                      textAnchor="middle"
                      fill="var(--medallion-back-primary)"
                      fontSize="7.4"
                      fontWeight="700"
                      fontFamily="var(--font-sans)"
                    >
                      {badge.unlocked ? 'UNLOCKED' : `${badge.progressPercent}%`}
                    </text>
                    <text
                      x="50"
                      y="62.5"
                      textAnchor="middle"
                      fill="var(--medallion-back-muted)"
                      fontSize="6"
                      fontWeight="600"
                      fontFamily="var(--font-mono)"
                    >
                      {badge.lastEarnedDate
                        ? formatEarnedDate(badge.lastEarnedDate)
                        : badge.progressLabel.slice(0, 16)}
                    </text>
                    <text
                      x="50"
                      y="74.5"
                      textAnchor="middle"
                      fill="var(--medallion-back-text)"
                      fontSize="7.2"
                      fontWeight="800"
                      fontFamily="var(--font-mono)"
                    >
                      {badge.timesEarned > 0
                        ? `EARNED ×${badge.timesEarned}`
                        : 'IN PROGRESS'}
                    </text>
                  </svg>
                </div>
              </div>
            </div>

            {isReducedMotion ? (
              <button
                type="button"
                data-testid="badge-static-flip-btn"
                onClick={() => setStaticShowBack((prev) => !prev)}
                className="h-9 px-4 rounded-full bg-white dark:bg-[#141418] border border-zinc-200 dark:border-white/15 inline-flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-white hover:border-zinc-400 dark:hover:border-[#E5F73B]/60 transition-colors cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5 text-[#5F6E00] dark:text-[#E5F73B]" aria-hidden="true" />
                <span>{staticShowBack ? 'Show Front' : 'Flip to Back'}</span>
              </button>
            ) : (
              <p className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold text-zinc-500 dark:text-zinc-400">
                <RotateCw className="w-3 h-3 text-[#5F6E00] dark:text-[#E5F73B]" aria-hidden="true" />
                <span>Drag to spin 360°</span>
              </p>
            )}
          </div>

          {/* Medallion Status & Criteria Card */}
          <div className="rounded-[20px] p-4 bg-zinc-50 dark:bg-[#1A1A20] border border-zinc-200/80 dark:border-white/[0.08] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {badge.unlocked ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#111114] dark:bg-[#E5F73B] text-[#E5F73B] dark:text-[#09090B] font-mono text-[10px] font-extrabold uppercase tracking-wider">
                    Unlocked
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-zinc-200/80 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300 font-mono text-[10px] font-bold uppercase tracking-wider">
                    <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                    Locked
                  </span>
                )}

                {badge.timesEarned > 0 && (
                  <span
                    data-testid="inspect-times-earned"
                    className="px-2 py-0.5 rounded-full bg-[#E5F73B]/20 dark:bg-[#E5F73B]/15 border border-[#7D8C00]/30 dark:border-[#E5F73B]/35 text-[#4E5A00] dark:text-[#E5F73B] font-mono text-[10px] font-extrabold tabular-nums"
                  >
                    ×{badge.timesEarned}
                  </span>
                )}
              </div>

              {badge.lastEarnedDate && (
                <span className="font-mono text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                  Last earned {formatEarnedDate(badge.lastEarnedDate)}
                </span>
              )}
            </div>

            <p className="text-xs sm:text-sm font-semibold text-zinc-800 dark:text-zinc-200 leading-relaxed">
              {badge.description}
            </p>

            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                <span
                  className={
                    badge.unlocked
                      ? 'font-bold text-[#5C6600] dark:text-[#E5F73B]'
                      : 'font-semibold text-zinc-600 dark:text-zinc-300'
                  }
                >
                  {badge.progressLabel}
                </span>
                <span className="font-bold text-zinc-500 dark:text-zinc-400">
                  {badge.progressPercent}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full hatched-track bg-zinc-200/80 dark:bg-white/[0.06] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    badge.unlocked
                      ? 'bg-[#6D7A00] dark:bg-[#E5F73B]'
                      : 'bg-zinc-500 dark:bg-[#E5F73B]/70'
                  }`}
                  style={{
                    width: `${
                      badge.progressPercent > 0 ? Math.max(4, badge.progressPercent) : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </BottomSheet>
  );
};
