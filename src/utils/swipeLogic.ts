import type { NavTab } from '../types/workLog';

export const TAB_ORDER: readonly NavTab[] = [
  'dashboard',
  'log',
  'history',
  'insights',
  'teams',
] as const;

export type SwipeAxis = 'undecided' | 'horizontal' | 'vertical';

export const HORIZONTAL_LOCK_RATIO = 1.35;
export const HORIZONTAL_MIN_PX = 14;
export const VERTICAL_LOCK_MIN_PX = 10;
export const SWIPE_COMMIT_WIDTH_RATIO = 0.22;
export const SWIPE_COMMIT_VELOCITY = 0.45; // px/ms

/**
 * Strict axis lock:
 * - Engages horizontal swipe ONLY when |deltaX| > |deltaY| * 1.35 AND |deltaX| > 14px.
 * - Yields immediately to native vertical scroll if vertical movement dominates.
 */
export function decideSwipeAxis(deltaX: number, deltaY: number): SwipeAxis {
  const absX = Math.abs(deltaX);
  const absY = Math.abs(deltaY);

  if (absX > absY * HORIZONTAL_LOCK_RATIO && absX > HORIZONTAL_MIN_PX) {
    return 'horizontal';
  }
  if (absY > VERTICAL_LOCK_MIN_PX && absY >= absX) {
    return 'vertical';
  }
  return 'undecided';
}

/**
 * Applies smooth rubber-band resistance at the left edge of the first tab
 * and the right edge of the last tab, while capping normal drag distance.
 */
export function computeDraggedOffset(
  deltaX: number,
  currentIndex: number,
  totalTabs: number,
  viewportWidth: number
): number {
  const safeWidth = Math.max(240, viewportWidth);
  const atLeftEdge = currentIndex <= 0 && deltaX > 0;
  const atRightEdge = currentIndex >= totalTabs - 1 && deltaX < 0;

  if (atLeftEdge || atRightEdge) {
    const sign = Math.sign(deltaX);
    const damped = Math.abs(deltaX) * 0.22;
    return sign * Math.min(44, damped);
  }

  const maxNormalDrag = safeWidth * 0.42;
  return Math.max(-maxNormalDrag, Math.min(maxNormalDrag, deltaX));
}

/**
 * Determines whether a completed horizontal swipe should advance to next tab,
 * return to previous tab, or snap back to the current tab.
 * Returns -1 (prev tab), 1 (next tab), or 0 (snap back).
 */
export function resolveSwipeCommit(params: {
  deltaX: number;
  velocityX: number; // px/ms, negative = swipe left (next tab), positive = swipe right (prev tab)
  currentIndex: number;
  totalTabs: number;
  viewportWidth: number;
}): -1 | 0 | 1 {
  const { deltaX, velocityX, currentIndex, totalTabs, viewportWidth } = params;
  const safeWidth = Math.max(240, viewportWidth);
  const thresholdPx = safeWidth * SWIPE_COMMIT_WIDTH_RATIO;

  const movedPastThreshold = Math.abs(deltaX) > thresholdPx;
  const fastFlick = Math.abs(velocityX) > SWIPE_COMMIT_VELOCITY && Math.abs(deltaX) > 24;

  if (!movedPastThreshold && !fastFlick) {
    return 0;
  }

  // Swiping left (negative deltaX) advances to the next tab (+1)
  if (deltaX < 0 && currentIndex < totalTabs - 1) {
    return 1;
  }

  // Swiping right (positive deltaX) returns to the previous tab (-1)
  if (deltaX > 0 && currentIndex > 0) {
    return -1;
  }

  return 0;
}
