import React, { useMemo } from 'react';
import { useMotionPreference } from '../hooks/useMotionPreference';
import { parseOdometerChars } from '../utils/motionPhysics';

const DIGIT_STRIP = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

interface OdometerNumberProps {
  value: string;
  className?: string;
}

/**
 * Zero-dependency rolling odometer display for KPI numbers.
 * Splits numeric strings character-by-character so each digit (0-9) rolls smoothly
 * inside a masked 1em viewport via GPU translate3d, while punctuation and units
 * stay crisp and static. Falls back to plain static text under Reduce Motion.
 */
export const OdometerNumber: React.FC<OdometerNumberProps> = React.memo(
  ({ value, className = '' }) => {
    const { isReducedMotion } = useMotionPreference();
    const tokens = useMemo(() => parseOdometerChars(value), [value]);

    if (isReducedMotion) {
      return (
        <span
          data-odometer="static"
          className={`inline-flex items-baseline tabular-nums ${className}`}
        >
          {value}
        </span>
      );
    }

    return (
      <span
        data-odometer="rolling"
        aria-label={value}
        className={`inline-flex items-center tabular-nums ${className}`}
      >
        <span className="sr-only">{value}</span>
        <span aria-hidden="true" className="inline-flex items-center">
          {tokens.map((token, idx) => {
            // Right-anchored index keeps the ones/tens columns mounted across digit-length shifts
            const stableKey = `pos-${tokens.length - 1 - idx}`;
            if (!token.isDigit || token.digit === null) {
              return (
                <span
                  key={`${stableKey}-${token.char}`}
                  style={{ height: '1.15em', lineHeight: '1.15em' }}
                  className="inline-block whitespace-pre"
                >
                  {token.char}
                </span>
              );
            }

            return (
              <span
                key={stableKey}
                style={{ height: '1.15em', lineHeight: '1.15em' }}
                className="relative inline-block overflow-hidden"
              >
                <span
                  style={{
                    transform: `translate3d(0, -${token.digit * 10}%, 0)`,
                    transition: 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                  className="flex flex-col will-change-transform"
                >
                  {DIGIT_STRIP.map((d) => (
                    <span
                      key={d}
                      style={{ height: '1.15em', lineHeight: '1.15em' }}
                      className="block text-center"
                    >
                      {d}
                    </span>
                  ))}
                </span>
              </span>
            );
          })}
        </span>
      </span>
    );
  }
);

OdometerNumber.displayName = 'OdometerNumber';
