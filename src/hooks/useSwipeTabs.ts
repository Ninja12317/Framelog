import { useEffect, useRef } from 'react';
import type { NavTab } from '../types/workLog';
import {
  TAB_ORDER,
  computeDraggedOffset,
  decideSwipeAxis,
  resolveSwipeCommit,
  type SwipeAxis,
} from '../utils/swipeLogic';

interface UseSwipeTabsOptions {
  activeTab: NavTab;
  disabled?: boolean;
  reducedMotion?: boolean;
  onSwipeCommit: (nextTab: NavTab, direction: 'left' | 'right') => void;
  onDragProgress?: (progress: number, isDragging: boolean) => void;
}

const INTERACTIVE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'OPTION']);

function isInsideProtectedZone(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (INTERACTIVE_TAGS.has(target.tagName)) return true;
  if (target.closest('[data-no-swipe="true"]')) return true;
  if (target.closest('[role="dialog"]')) return true;
  return false;
}

/**
 * 60fps zero-re-render Instagram-style horizontal tab swipe hook.
 * Manipulates the container DOM node directly via GPU translate3d during touchmove,
 * emits normalized [-1, +1] drag progress for the finger-tracked bottom dock pill,
 * and only updates React state once on touchend if a tab change is committed.
 */
export function useSwipeTabs({
  activeTab,
  disabled = false,
  reducedMotion = false,
  onSwipeCommit,
  onDragProgress,
}: UseSwipeTabsOptions) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activeTabRef = useRef<NavTab>(activeTab);
  const disabledRef = useRef<boolean>(disabled);
  const reducedMotionRef = useRef<boolean>(reducedMotion);
  const onCommitRef = useRef(onSwipeCommit);
  const onDragProgressRef = useRef(onDragProgress);

  activeTabRef.current = activeTab;
  disabledRef.current = disabled;
  reducedMotionRef.current = reducedMotion;
  onCommitRef.current = onSwipeCommit;
  onDragProgressRef.current = onDragProgress;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let tracking = false;
    let axis: SwipeAxis = 'undecided';
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let startTime = 0;
    let lastTime = 0;
    let velocityX = 0;
    let rafId: number | null = null;
    let resetTimerId: number | null = null;
    let pendingTranslateX = 0;
    let pendingProgress = 0;

    const clearResetTimer = () => {
      if (resetTimerId !== null) {
        window.clearTimeout(resetTimerId);
        resetTimerId = null;
      }
    };

    const applyTransform = (x: number, withTransition: boolean) => {
      if (withTransition && !reducedMotionRef.current) {
        el.style.transition = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)';
      } else {
        el.style.transition = 'none';
      }
      el.style.transform = x === 0 ? '' : `translate3d(${x}px, 0, 0)`;
      if (x === 0) {
        el.style.willChange = '';
      } else {
        el.style.willChange = 'transform';
      }
    };

    const resetTransformSmooth = () => {
      clearResetTimer();
      applyTransform(0, true);
      resetTimerId = window.setTimeout(() => {
        resetTimerId = null;
        if (!tracking) {
          el.style.transition = '';
          el.style.transform = '';
          el.style.willChange = '';
        }
      }, reducedMotionRef.current ? 0 : 270);
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (disabledRef.current) return;
      if (e.touches.length !== 1) return;
      if (isInsideProtectedZone(e.target)) return;

      clearResetTimer();
      const touch = e.touches[0];
      tracking = true;
      axis = 'undecided';
      startX = touch.clientX;
      startY = touch.clientY;
      lastX = touch.clientX;
      startTime = performance.now();
      lastTime = startTime;
      velocityX = 0;
      pendingTranslateX = 0;
      pendingProgress = 0;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!tracking || e.touches.length !== 1) return;

      const touch = e.touches[0];
      const deltaX = touch.clientX - startX;
      const deltaY = touch.clientY - startY;

      if (axis === 'undecided') {
        axis = decideSwipeAxis(deltaX, deltaY);
        if (axis === 'vertical') {
          tracking = false;
          return;
        }
        if (axis === 'undecided') {
          return;
        }
      }

      if (axis === 'horizontal') {
        // Prevent horizontal overscroll rubber-banding while dragging tabs
        if (e.cancelable) {
          e.preventDefault();
        }

        const now = performance.now();
        const dt = Math.max(1, now - lastTime);
        velocityX = (touch.clientX - lastX) / dt;
        lastX = touch.clientX;
        lastTime = now;

        const safeWidth = Math.max(240, window.innerWidth);
        const currentIndex = TAB_ORDER.indexOf(activeTabRef.current);
        pendingTranslateX = computeDraggedOffset(
          deltaX,
          currentIndex,
          TAB_ORDER.length,
          safeWidth
        );
        const maxDrag = Math.max(120, safeWidth * 0.42);
        pendingProgress = Math.max(-1, Math.min(1, -pendingTranslateX / maxDrag));

        if (rafId === null) {
          rafId = window.requestAnimationFrame(() => {
            rafId = null;
            if (tracking && axis === 'horizontal') {
              if (!reducedMotionRef.current) {
                applyTransform(pendingTranslateX, false);
                onDragProgressRef.current?.(pendingProgress, true);
              }
            }
          });
        }
      }
    };

    const finishTouch = (e: TouchEvent) => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }

      if (!tracking) return;
      const wasHorizontal = axis === 'horizontal';
      tracking = false;
      axis = 'undecided';

      if (!wasHorizontal) return;

      const changedTouch = e.changedTouches[0];
      const finalDeltaX = changedTouch ? changedTouch.clientX - startX : lastX - startX;
      const elapsed = Math.max(1, performance.now() - startTime);
      const avgVelocity = finalDeltaX / elapsed;
      const effectiveVelocity =
        Math.abs(velocityX) > Math.abs(avgVelocity) ? velocityX : avgVelocity;

      const currentIndex = TAB_ORDER.indexOf(activeTabRef.current);
      const step = resolveSwipeCommit({
        deltaX: finalDeltaX,
        velocityX: effectiveVelocity,
        currentIndex,
        totalTabs: TAB_ORDER.length,
        viewportWidth: window.innerWidth,
      });

      if (step !== 0) {
        const nextTab = TAB_ORDER[currentIndex + step];
        // Clear drag transform immediately so the new tab's directional enter animation takes over smoothly
        el.style.transition = '';
        el.style.transform = '';
        el.style.willChange = '';
        onCommitRef.current(nextTab, step > 0 ? 'left' : 'right');
      } else {
        resetTransformSmooth();
        onDragProgressRef.current?.(0, false);
      }
    };

    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', finishTouch, { passive: true });
    el.addEventListener('touchcancel', finishTouch, { passive: true });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      clearResetTimer();
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', finishTouch);
      el.removeEventListener('touchcancel', finishTouch);
    };
  }, []);

  return containerRef;
}
