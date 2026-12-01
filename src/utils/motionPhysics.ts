export type MotionPreferenceMode = 'system' | 'on' | 'off';

export const REDUCE_MOTION_STORAGE_KEY = 'framelog_reduce_motion';

export function parseStoredMotionPreference(raw: string | null): MotionPreferenceMode {
  if (raw === 'on' || raw === 'off' || raw === 'system') {
    return raw;
  }
  return 'system';
}

export function resolveReducedMotion(
  mode: MotionPreferenceMode,
  osPrefersReduced: boolean
): boolean {
  if (mode === 'on') return true;
  if (mode === 'off') return false;
  return osPrefersReduced;
}

export interface DockPillTransform {
  translatePercent: number;
  scaleX: number;
  transform: string;
}

/**
 * Computes GPU-only transform values for the 5-tab bottom dock indicator pill.
 *
 * - `dragProgress` is normalized in [-1, +1]:
 *   +1 means dragging left toward the next tab (activeIndex + 1)
 *   -1 means dragging right toward the previous tab (activeIndex - 1)
 * - `scaleX` stretches elastically up to 1.22 at 50% drag progress and returns to 1.0 on landing.
 * - Under reduced motion, snaps strictly to activeIndex with zero stretch.
 */
export function computeDockPillTransform(
  activeIndex: number,
  totalTabs: number,
  dragProgress: number,
  reducedMotion: boolean
): DockPillTransform {
  const safeTotal = Math.max(1, totalTabs);
  const maxIndex = safeTotal - 1;
  const clampedActive = Math.max(0, Math.min(maxIndex, activeIndex));

  if (reducedMotion) {
    const translatePercent = clampedActive * 100;
    return {
      translatePercent,
      scaleX: 1,
      transform: `translate3d(${translatePercent.toFixed(3)}%, 0, 0) scaleX(1)`,
    };
  }

  const clampedProgress = Math.max(-1, Math.min(1, Number.isFinite(dragProgress) ? dragProgress : 0));
  const targetIndex = Math.max(0, Math.min(maxIndex, clampedActive + clampedProgress));
  const effectiveDelta = Math.abs(targetIndex - clampedActive);
  const scaleX = 1 + 0.22 * Math.sin(Math.PI * Math.min(1, effectiveDelta));
  const translatePercent = targetIndex * 100;

  return {
    translatePercent,
    scaleX,
    transform: `translate3d(${translatePercent.toFixed(3)}%, 0, 0) scaleX(${scaleX.toFixed(4)})`,
  };
}

/**
 * Computes the vertical translation for a draggable bottom sheet.
 * Downward drag tracks 1:1; upward drag applies soft 0.15x rubber-band resistance.
 */
export function computeSheetDragY(rawDeltaY: number): number {
  if (!Number.isFinite(rawDeltaY)) return 0;
  if (rawDeltaY >= 0) return rawDeltaY;
  return rawDeltaY * 0.15;
}

/**
 * Determines whether releasing a bottom sheet drag should dismiss it.
 * Dismisses if dragged past 30% of sheet height or flicked downward quickly.
 */
export function shouldDismissSheet(
  deltaY: number,
  velocityY: number,
  sheetHeight: number
): boolean {
  if (deltaY <= 0) return false;
  const safeHeight = Math.max(120, Number.isFinite(sheetHeight) ? sheetHeight : 400);
  if (deltaY > safeHeight * 0.3) return true;
  if (velocityY > 0.55 && deltaY > 36) return true;
  return false;
}

export interface OdometerToken {
  char: string;
  isDigit: boolean;
  digit: number | null;
}

/**
 * Splits a formatted KPI string into individual tokens for rolling digit columns.
 */
export function parseOdometerChars(value: string): OdometerToken[] {
  const tokens: OdometerToken[] = [];
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i];
    const code = char.charCodeAt(0);
    if (code >= 48 && code <= 57) {
      tokens.push({ char, isDigit: true, digit: code - 48 });
    } else {
      tokens.push({ char, isDigit: false, digit: null });
    }
  }
  return tokens;
}

/**
 * Formats logged duration seconds into a floating delta badge string like "+02:40".
 */
export function formatSavedDelta(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `+${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
