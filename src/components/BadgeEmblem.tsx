import React, { useEffect, useId, useState } from 'react';
import type { AchievementBadgeId } from '../utils/achievements';
import { useMotionPreference } from '../hooks/useMotionPreference';

export type MedallionShape = 'hex' | 'circle';

export const BADGE_PLATE_SHAPES: Record<AchievementBadgeId, MedallionShape> = {
  'daily-warmup': 'hex',
  'daily-sprinter': 'circle',
  'studio-marathon': 'hex',
  'weekly-rhythm': 'circle',
  'weekly-60m-club': 'hex',
  'weekly-powerhouse': 'circle',
  'monthly-builder': 'hex',
  'monthly-pro': 'circle',
  'monthly-legend': 'hex',
  'first-hour-shipped': 'circle',
  'seven-day-iron-streak': 'hex',
  'zero-rework-week': 'circle',
};

// Shared precision-machined silhouettes (viewBox 0 0 100 100)
export const HEX_OUTER_PATH =
  'M 50 5 L 89 27.5 L 89 72.5 L 50 95 L 11 72.5 L 11 27.5 Z';
export const HEX_INNER_PATH =
  'M 50 11 L 83.8 30.5 L 83.8 69.5 L 50 89 L 16.2 69.5 L 16.2 30.5 Z';
const HEX_PROGRESS_PATH =
  'M 50 7.5 L 86.8 28.75 L 86.8 71.25 L 50 92.5 L 13.2 71.25 L 13.2 28.75 Z';

// Perimeter of the hex progress path (6 edges * ~42.5px = 255) & circle (2 * pi * 42.5 = 267.04)
const HEX_PERIMETER = 255;
const CIRCLE_PERIMETER = 267.04;

interface BadgeEmblemProps {
  badgeId: AchievementBadgeId;
  unlocked: boolean;
  progressPercent: number;
  size?: number;
  animateOnMount?: boolean;
  disableSheen?: boolean;
  className?: string;
}

function renderEmblemVector(
  badgeId: AchievementBadgeId,
  unlocked: boolean,
  compact: boolean
): React.ReactNode {
  const strokeColor = unlocked
    ? 'var(--medallion-inlay)'
    : 'var(--medallion-locked-wire)';
  const subStroke = unlocked
    ? 'var(--medallion-inlay-sub)'
    : 'var(--medallion-locked-wire)';
  const fillPrimary = unlocked ? 'var(--medallion-inlay)' : 'none';
  const sw = compact ? 4.2 : 3.2;

  switch (badgeId) {
    // 1. Daily Warmup — hex plate + ignition shutter
    case 'daily-warmup':
      return (
        <g stroke={strokeColor} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <circle cx="50" cy="50" r="21" stroke={subStroke} strokeWidth={compact ? 2.6 : 2} strokeDasharray="6 4" />
          <path d="M50 28 L61 44 L50 50 Z" fill={fillPrimary} strokeWidth={sw * 0.7} />
          <path d="M68 42 L58 58 L50 50 Z" fill={unlocked ? 'var(--medallion-inlay-sub)' : 'none'} strokeWidth={sw * 0.7} />
          <path d="M61 69 L42 64 L50 50 Z" fill={fillPrimary} strokeWidth={sw * 0.7} />
          <path d="M32 58 L42 42 L50 50 Z" fill={unlocked ? 'var(--medallion-inlay-sub)' : 'none'} strokeWidth={sw * 0.7} />
          <circle cx="50" cy="50" r="5.5" fill={unlocked ? 'var(--medallion-plate-bot)' : 'var(--medallion-locked-bg)'} stroke={strokeColor} strokeWidth={sw * 0.85} />
          <path d="M50 22 V26 M50 74 V78" strokeWidth={sw * 0.8} />
        </g>
      );

    // 2. Daily Sprinter — circle plate + precision timecode chevron
    case 'daily-sprinter':
      return (
        <g stroke={strokeColor} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M31 35 L46 50 L31 65" strokeWidth={sw * 1.25} />
          <path d="M48 31 L67 50 L48 69" strokeWidth={sw * 1.35} />
          <line x1="25" y1="50" x2="36" y2="50" stroke={subStroke} strokeWidth={sw * 0.85} />
          <circle cx="72" cy="50" r="3" fill={fillPrimary} strokeWidth={sw * 0.6} />
          <path d="M39 24 H61 M39 76 H61" stroke={subStroke} strokeWidth={compact ? 2.5 : 1.8} />
        </g>
      );

    // 3. Studio Marathon — hex plate + triple film-frame chevron
    case 'studio-marathon':
      return (
        <g stroke={strokeColor} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M31 37 L50 26 L69 37" strokeWidth={sw * 1.15} />
          <path d="M31 51 L50 40 L69 51" strokeWidth={sw * 1.25} />
          <path d="M31 65 L50 54 L69 65" strokeWidth={sw * 1.15} />
          <rect x="44" y="67" width="12" height="6" rx="1.5" fill={fillPrimary} strokeWidth={sw * 0.6} />
          <line x1="29" y1="44" x2="29" y2="62" stroke={subStroke} strokeWidth={sw * 0.7} />
          <line x1="71" y1="44" x2="71" y2="62" stroke={subStroke} strokeWidth={sw * 0.7} />
        </g>
      );

    // 4. Weekly Rhythm — circle plate + 5-bar calibrated waveform
    case 'weekly-rhythm':
      return (
        <g stroke={strokeColor} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <line x1="24" y1="50" x2="76" y2="50" stroke={subStroke} strokeWidth={compact ? 2.2 : 1.6} strokeDasharray="2 3" />
          <rect x="27" y="42" width="5.5" height="16" rx="2.75" fill={fillPrimary} strokeWidth={sw * 0.7} />
          <rect x="37" y="32" width="5.5" height="36" rx="2.75" fill={fillPrimary} strokeWidth={sw * 0.7} />
          <rect x="47.25" y="25" width="5.5" height="50" rx="2.75" fill={fillPrimary} strokeWidth={sw * 0.7} />
          <rect x="57.5" y="34" width="5.5" height="32" rx="2.75" fill={fillPrimary} strokeWidth={sw * 0.7} />
          <rect x="67.5" y="40" width="5.5" height="20" rx="2.75" fill={fillPrimary} strokeWidth={sw * 0.7} />
        </g>
      );

    // 5. Weekly 60m Club — hex plate + 60-minute cinema dial
    case 'weekly-60m-club':
      return (
        <g stroke={strokeColor} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <circle cx="50" cy="51" r="22" strokeWidth={sw} />
          <path d="M44 24 H56" strokeWidth={sw} />
          <line x1="50" y1="24" x2="50" y2="29" strokeWidth={sw * 0.9} />
          <path d="M50 34 V38 M67 51 H63 M50 68 V64 M33 51 H37" stroke={subStroke} strokeWidth={sw * 0.8} />
          <path d="M50 51 L50 38" strokeWidth={sw * 1.1} />
          <path d="M50 51 L60 57" strokeWidth={sw * 1.1} />
          <circle cx="50" cy="51" r="3" fill={fillPrimary} strokeWidth={sw * 0.6} />
        </g>
      );

    // 6. Weekly Powerhouse — circle plate + interlocking studio film reel
    case 'weekly-powerhouse':
      return (
        <g stroke={strokeColor} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <circle cx="50" cy="50" r="23" strokeWidth={sw} />
          <circle cx="50" cy="50" r="6" fill={fillPrimary} strokeWidth={sw * 0.8} />
          <circle cx="50" cy="35" r="5" strokeWidth={sw * 0.85} />
          <circle cx="63" cy="57.5" r="5" strokeWidth={sw * 0.85} />
          <circle cx="37" cy="57.5" r="5" strokeWidth={sw * 0.85} />
          <path d="M50 40 V44 M58.5 55 L55 53 M41.5 55 L45 53" stroke={subStroke} strokeWidth={sw * 0.75} />
        </g>
      );

    // 7. Monthly Builder — hex plate + stepped timeline blocks
    case 'monthly-builder':
      return (
        <g stroke={strokeColor} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <rect x="27" y="57" width="16" height="9" rx="2" fill={fillPrimary} strokeWidth={sw * 0.75} />
          <rect x="37" y="45" width="24" height="9" rx="2" fill={fillPrimary} strokeWidth={sw * 0.75} />
          <rect x="49" y="33" width="24" height="9" rx="2" fill={fillPrimary} strokeWidth={sw * 0.75} />
          <line x1="62" y1="26" x2="62" y2="72" stroke={subStroke} strokeWidth={sw * 0.8} strokeDasharray="3 3" />
          <polygon points="58,25 66,25 62,30" fill={fillPrimary} strokeWidth={sw * 0.5} />
        </g>
      );

    // 8. Monthly Pro — circle plate + 6-blade camera aperture crest
    case 'monthly-pro':
      return (
        <g stroke={strokeColor} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <circle cx="50" cy="50" r="23" strokeWidth={sw} />
          <polygon
            points="50,39 59.5,44.5 59.5,55.5 50,61 40.5,55.5 40.5,44.5"
            fill={unlocked ? 'var(--medallion-inlay-sub)' : 'none'}
            strokeWidth={sw * 0.9}
          />
          <line x1="50" y1="39" x2="64" y2="31" strokeWidth={sw * 0.85} />
          <line x1="59.5" y1="44.5" x2="72.5" y2="52" strokeWidth={sw * 0.85} />
          <line x1="59.5" y1="55.5" x2="59.5" y2="70.5" strokeWidth={sw * 0.85} />
          <line x1="50" y1="61" x2="36" y2="69" strokeWidth={sw * 0.85} />
          <line x1="40.5" y1="55.5" x2="27.5" y2="48" strokeWidth={sw * 0.85} />
          <line x1="40.5" y1="44.5" x2="40.5" y2="29.5" strokeWidth={sw * 0.85} />
        </g>
      );

    // 9. Monthly Legend — hex plate + machined crown over film sprocket
    case 'monthly-legend':
      return (
        <g stroke={strokeColor} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path
            d="M28 54 L31 35 L42 44 L50 30 L58 44 L69 35 L72 54 Z"
            fill={fillPrimary}
            strokeWidth={sw * 0.85}
          />
          <rect x="28" y="59" width="44" height="10" rx="2.5" strokeWidth={sw * 0.9} />
          <rect x="33" y="62.2" width="4.5" height="3.6" rx="0.8" fill={fillPrimary} stroke="none" />
          <rect x="43" y="62.2" width="4.5" height="3.6" rx="0.8" fill={fillPrimary} stroke="none" />
          <rect x="52.5" y="62.2" width="4.5" height="3.6" rx="0.8" fill={fillPrimary} stroke="none" />
          <rect x="62.5" y="62.2" width="4.5" height="3.6" rx="0.8" fill={fillPrimary} stroke="none" />
        </g>
      );

    // 10. First Hour Shipped — circle plate + clapperboard checkmark seal
    case 'first-hour-shipped':
      return (
        <g stroke={strokeColor} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <rect x="28" y="33" width="44" height="36" rx="4" strokeWidth={sw} />
          <line x1="28" y1="44" x2="72" y2="44" strokeWidth={sw * 0.85} />
          <line x1="37" y1="33" x2="42" y2="44" strokeWidth={sw * 0.85} />
          <line x1="49" y1="33" x2="54" y2="44" strokeWidth={sw * 0.85} />
          <line x1="61" y1="33" x2="66" y2="44" strokeWidth={sw * 0.85} />
          <path d="M40 56 L47.5 63 L61 49.5" strokeWidth={sw * 1.25} />
        </g>
      );

    // 11. 7-Day Iron Streak — hex plate + 7-segment interlocking chain
    case 'seven-day-iron-streak':
      return (
        <g stroke={strokeColor} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <rect x="38" y="25" width="24" height="15" rx="7.5" strokeWidth={sw} />
          <rect x="38" y="60" width="24" height="15" rx="7.5" strokeWidth={sw} />
          <rect x="42.5" y="35" width="15" height="30" rx="7.5" fill={unlocked ? 'var(--medallion-plate-bot)' : 'var(--medallion-locked-bg)'} strokeWidth={sw} />
          <circle cx="50" cy="43" r="2.2" fill={fillPrimary} stroke="none" />
          <circle cx="50" cy="50" r="2.2" fill={fillPrimary} stroke="none" />
          <circle cx="50" cy="57" r="2.2" fill={fillPrimary} stroke="none" />
          <path d="M27 42 V58 M73 42 V58" stroke={subStroke} strokeWidth={sw * 0.75} strokeDasharray="3 3" />
        </g>
      );

    // 12. Zero-Rework Week — circle plate + diamond target reticle
    case 'zero-rework-week':
      return (
        <g stroke={strokeColor} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <circle cx="50" cy="50" r="21" stroke={subStroke} strokeWidth={sw * 0.85} />
          <path d="M50 22 V32 M50 68 V78 M22 50 H32 M68 50 H78" strokeWidth={sw} />
          <polygon
            points="50,36 64,50 50,64 36,50"
            fill={fillPrimary}
            strokeWidth={sw * 0.85}
          />
          <circle cx="50" cy="50" r="4.5" fill={unlocked ? 'var(--medallion-plate-bot)' : 'var(--medallion-locked-bg)'} stroke="none" />
        </g>
      );
  }
}

export const BadgeEmblem: React.FC<BadgeEmblemProps> = React.memo(
  ({
    badgeId,
    unlocked,
    progressPercent,
    size = 56,
    animateOnMount = true,
    disableSheen = false,
    className = '',
  }) => {
    const { isReducedMotion } = useMotionPreference();
    const uid = useId().replace(/:/g, '');
    const shape = BADGE_PLATE_SHAPES[badgeId];
    const compact = size <= 28;
    const clampedPct = Number.isFinite(progressPercent)
      ? Math.max(0, Math.min(100, progressPercent))
      : 0;

    // Live Timecode Ring Fill animation on mount for locked/in-progress medallions
    const [displayPct, setDisplayPct] = useState<number>(
      !animateOnMount || isReducedMotion || unlocked ? clampedPct : 0
    );

    useEffect(() => {
      if (!animateOnMount || isReducedMotion || unlocked) {
        setDisplayPct(clampedPct);
        return;
      }
      setDisplayPct(0);
      const rafId = window.requestAnimationFrame(() => {
        setDisplayPct(clampedPct);
      });
      return () => window.cancelAnimationFrame(rafId);
    }, [clampedPct, animateOnMount, isReducedMotion, unlocked]);

    const perimeter = shape === 'hex' ? HEX_PERIMETER : CIRCLE_PERIMETER;
    const dashOffset = perimeter * (1 - displayPct / 100);
    const showSheen = unlocked && !isReducedMotion && !disableSheen && !compact;

    const plateGradId = `fl-plate-${uid}`;
    const rimGradId = `fl-rim-${uid}`;
    const sheenGradId = `fl-sheen-${uid}`;
    const clipId = `fl-clip-${uid}`;

    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden="true"
        className={`shrink-0 select-none ${showSheen ? 'badge-sheen-host' : ''} ${className}`}
      >
        <defs>
          <linearGradient id={plateGradId} x1="16%" y1="8%" x2="84%" y2="92%">
            <stop offset="0%" stopColor="var(--medallion-plate-top)" />
            <stop offset="100%" stopColor="var(--medallion-plate-bot)" />
          </linearGradient>

          <linearGradient id={rimGradId} x1="10%" y1="0%" x2="90%" y2="100%">
            <stop offset="0%" stopColor="var(--medallion-rim-hi)" />
            <stop offset="55%" stopColor="var(--medallion-plate-top)" />
            <stop offset="100%" stopColor="var(--medallion-rim-lo)" />
          </linearGradient>

          <linearGradient id={sheenGradId} x1="0%" y1="0%" x2="100%" y2="20%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>

          <clipPath id={clipId}>
            {shape === 'hex' ? (
              <path d={HEX_OUTER_PATH} />
            ) : (
              <circle cx="50" cy="50" r="45" />
            )}
          </clipPath>
        </defs>

        {unlocked ? (
          <g>
            {/* Outer Chamfered Machined Bevel */}
            {shape === 'hex' ? (
              <>
                <path
                  d={HEX_OUTER_PATH}
                  fill={`url(#${plateGradId})`}
                  stroke={`url(#${rimGradId})`}
                  strokeWidth={compact ? 5.5 : 3.6}
                  strokeLinejoin="round"
                />
                {!compact && (
                  <path
                    d={HEX_INNER_PATH}
                    fill="none"
                    stroke="var(--medallion-inner-ring)"
                    strokeWidth="1.25"
                    strokeLinejoin="round"
                  />
                )}
              </>
            ) : (
              <>
                <circle
                  cx="50"
                  cy="50"
                  r="45"
                  fill={`url(#${plateGradId})`}
                  stroke={`url(#${rimGradId})`}
                  strokeWidth={compact ? 5.5 : 3.6}
                />
                {!compact && (
                  <circle
                    cx="50"
                    cy="50"
                    r="39.5"
                    fill="none"
                    stroke="var(--medallion-inner-ring)"
                    strokeWidth="1.25"
                  />
                )}
              </>
            )}

            {/* Subtle Industrial Timecode Index Marks */}
            {!compact && (
              <g stroke="var(--medallion-inlay-sub)" strokeWidth="1.4" strokeLinecap="round">
                <line x1="50" y1="12.5" x2="50" y2="16" />
                <line x1="50" y1="84" x2="50" y2="87.5" />
                <line x1="15" y1="50" x2="18.5" y2="50" />
                <line x1="81.5" y1="50" x2="85" y2="50" />
              </g>
            )}

            {/* Bespoke Cinema-Hardware Geometric Inlay */}
            {renderEmblemVector(badgeId, true, compact)}

            {/* Clipped Diagonal Brushed Metallic Sheen Sweep */}
            {showSheen && (
              <g clipPath={`url(#${clipId})`}>
                <rect
                  x="-52"
                  y="-12"
                  width="36"
                  height="124"
                  fill={`url(#${sheenGradId})`}
                  className="badge-sheen-bar"
                />
              </g>
            )}
          </g>
        ) : (
          <g>
            {/* Recessed Carbon Wireframe Blueprint Plate */}
            {shape === 'hex' ? (
              <>
                <path
                  d={HEX_OUTER_PATH}
                  fill="var(--medallion-locked-bg)"
                  stroke="var(--medallion-locked-ring-track)"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                {/* Blueprint Guide Crosshair */}
                {!compact && (
                  <path
                    d="M50 16 V84 M20 50 H80"
                    stroke="var(--medallion-locked-ring-track)"
                    strokeWidth="0.9"
                    strokeDasharray="2 3"
                  />
                )}
                {/* Segmented Timecode Track */}
                <path
                  d={HEX_PROGRESS_PATH}
                  fill="none"
                  stroke="var(--medallion-locked-ring-track)"
                  strokeWidth={compact ? 5.2 : 3.4}
                  strokeLinejoin="round"
                  strokeDasharray="8 3"
                />
                {/* Live Solid Volt Progress Fill */}
                {clampedPct > 0 && (
                  <path
                    d={HEX_PROGRESS_PATH}
                    fill="none"
                    stroke="var(--medallion-locked-ring-fill)"
                    strokeWidth={compact ? 5.2 : 3.6}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={perimeter}
                    strokeDashoffset={dashOffset}
                    className={isReducedMotion ? '' : 'badge-ring-fill'}
                  />
                )}
              </>
            ) : (
              <>
                <circle
                  cx="50"
                  cy="50"
                  r="45"
                  fill="var(--medallion-locked-bg)"
                  stroke="var(--medallion-locked-ring-track)"
                  strokeWidth="1.8"
                />
                {!compact && (
                  <path
                    d="M50 16 V84 M16 50 H84"
                    stroke="var(--medallion-locked-ring-track)"
                    strokeWidth="0.9"
                    strokeDasharray="2 3"
                  />
                )}
                {/* Segmented Timecode Track */}
                <circle
                  cx="50"
                  cy="50"
                  r="42.5"
                  fill="none"
                  stroke="var(--medallion-locked-ring-track)"
                  strokeWidth={compact ? 5.2 : 3.4}
                  strokeDasharray="8 3"
                />
                {/* Live Solid Volt Progress Fill (starts at 12 o'clock) */}
                {clampedPct > 0 && (
                  <circle
                    cx="50"
                    cy="50"
                    r="42.5"
                    fill="none"
                    stroke="var(--medallion-locked-ring-fill)"
                    strokeWidth={compact ? 5.2 : 3.6}
                    strokeLinecap="round"
                    strokeDasharray={perimeter}
                    strokeDashoffset={dashOffset}
                    transform="rotate(-90 50 50)"
                    className={isReducedMotion ? '' : 'badge-ring-fill'}
                  />
                )}
              </>
            )}

            {/* Blueprint Wireframe Icon */}
            <g opacity={0.82}>{renderEmblemVector(badgeId, false, compact)}</g>
          </g>
        )}
      </svg>
    );
  }
);

BadgeEmblem.displayName = 'BadgeEmblem';
