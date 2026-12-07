import React, { useCallback, useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useMotionPreference } from '../hooks/useMotionPreference';
import { computeSheetDragY, shouldDismissSheet } from '../utils/motionPhysics';

interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  zIndexClass?: string;
  disableEscapeClose?: boolean;
  noBackdropBlur?: boolean;
  headerAction?: React.ReactNode;
  testId?: string;
  children: React.ReactNode;
}

const MOBILE_BREAKPOINT_PX = 768;

/**
 * Native-feeling draggable BottomSheet on mobile (< 768px) and centered modal on desktop (>= 768px).
 * Supports 1:1 downward drag-to-dismiss with 0.15x upward rubber-band resistance,
 * full gesture isolation from the parent 5-tab horizontal swipe container,
 * Escape / backdrop dismiss, and instant static show/hide under Reduce Motion.
 */
export const BottomSheet: React.FC<BottomSheetProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'md:max-w-xl',
  zIndexClass = 'z-[55]',
  disableEscapeClose = false,
  noBackdropBlur = false,
  headerAction,
  testId = 'bottom-sheet',
  children,
}) => {
  const { isReducedMotion } = useMotionPreference();
  const titleId = useId();
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const dragStateRef = useRef<{
    active: boolean;
    fromHandle: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    lastY: number;
    lastTime: number;
    velocityY: number;
    currentDragY: number;
    lockedVertical: boolean;
  }>({
    active: false,
    fromHandle: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    lastY: 0,
    lastTime: 0,
    velocityY: 0,
    currentDragY: 0,
    lockedVertical: false,
  });

  const resetSheetVisuals = useCallback(() => {
    const sheet = sheetRef.current;
    const backdrop = backdropRef.current;
    if (sheet) {
      sheet.style.transition = '';
      sheet.style.transform = '';
      sheet.style.willChange = '';
    }
    if (backdrop) {
      backdrop.style.transition = '';
      backdrop.style.opacity = '';
    }
  }, []);

  // Body scroll lock + Escape key handling while open
  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !disableEscapeClose) {
        e.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [isOpen, onClose, disableEscapeClose]);

  useEffect(() => {
    if (isOpen) {
      resetSheetVisuals();
    }
  }, [isOpen, resetSheetVisuals]);

  if (!isOpen) return null;

  const isMobileViewport = () =>
    typeof window !== 'undefined' && window.innerWidth < MOBILE_BREAKPOINT_PX;

  const startDrag = (e: React.PointerEvent, fromHandle: boolean) => {
    e.stopPropagation();
    if (!isMobileViewport()) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    // Ignore drags initiated directly on inputs/textareas/selects or 3D interactive stages inside the body
    const target = e.target as Element | null;
    if (
      !fromHandle &&
      target?.closest('input, textarea, select, button, a, [data-no-sheet-drag="true"]')
    ) {
      return;
    }

    // Body drag is only eligible when scrolled cleanly to the very top
    if (!fromHandle && bodyRef.current && bodyRef.current.scrollTop > 0) {
      return;
    }

    const now = performance.now();
    dragStateRef.current = {
      active: true,
      fromHandle,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastY: e.clientY,
      lastTime: now,
      velocityY: 0,
      currentDragY: 0,
      lockedVertical: fromHandle,
    };

    if (fromHandle && sheetRef.current) {
      try {
        (e.currentTarget as Element).setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }
    }
  };

  const moveDrag = (e: React.PointerEvent) => {
    e.stopPropagation();
    const state = dragStateRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;

    const rawDeltaX = e.clientX - state.startX;
    const rawDeltaY = e.clientY - state.startY;

    if (!state.lockedVertical) {
      // Wait for clear downward vertical intent when dragging from the scrollable body
      if (Math.abs(rawDeltaX) > Math.abs(rawDeltaY) && Math.abs(rawDeltaX) > 8) {
        state.active = false;
        return;
      }
      if (rawDeltaY < -6) {
        // User wants to scroll body content downward
        state.active = false;
        return;
      }
      if (rawDeltaY > 6) {
        if (bodyRef.current && bodyRef.current.scrollTop > 0) {
          state.active = false;
          return;
        }
        state.lockedVertical = true;
      } else {
        return;
      }
    }

    const now = performance.now();
    const dt = Math.max(1, now - state.lastTime);
    state.velocityY = (e.clientY - state.lastY) / dt;
    state.lastY = e.clientY;
    state.lastTime = now;

    const dragY = computeSheetDragY(rawDeltaY);
    state.currentDragY = dragY;

    const sheet = sheetRef.current;
    const backdrop = backdropRef.current;
    if (sheet) {
      sheet.style.transition = 'none';
      sheet.style.willChange = 'transform';
      sheet.style.transform = `translate3d(0, ${dragY.toFixed(1)}px, 0)`;
    }
    if (backdrop && dragY > 0 && sheet) {
      const ratio = Math.min(0.65, dragY / Math.max(200, sheet.offsetHeight));
      backdrop.style.transition = 'none';
      backdrop.style.opacity = String(1 - ratio);
    }
  };

  const finishDrag = (e: React.PointerEvent) => {
    e.stopPropagation();
    const state = dragStateRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;

    const wasLocked = state.lockedVertical;
    const finalY = state.currentDragY;
    const finalVelocity = state.velocityY;
    state.active = false;
    state.pointerId = null;

    if (!wasLocked) return;

    const sheet = sheetRef.current;
    const backdrop = backdropRef.current;
    const sheetHeight = sheet ? sheet.offsetHeight : 420;

    if (shouldDismissSheet(finalY, finalVelocity, sheetHeight)) {
      if (isReducedMotion) {
        resetSheetVisuals();
        onClose();
        return;
      }
      if (sheet) {
        sheet.style.transition = 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)';
        sheet.style.transform = 'translate3d(0, 100%, 0)';
      }
      if (backdrop) {
        backdrop.style.transition = 'opacity 200ms ease-out';
        backdrop.style.opacity = '0';
      }
      closeTimerRef.current = window.setTimeout(() => {
        resetSheetVisuals();
        onClose();
      }, 210);
      return;
    }

    // Spring back cleanly to resting position
    if (sheet) {
      sheet.style.transition = isReducedMotion
        ? 'none'
        : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)';
      sheet.style.transform = 'translate3d(0, 0, 0)';
    }
    if (backdrop) {
      backdrop.style.transition = isReducedMotion ? 'none' : 'opacity 200ms ease-out';
      backdrop.style.opacity = '1';
    }
  };

  const sheetNode = (
    <div
      ref={backdropRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-no-swipe="true"
      data-testid={testId}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className={`fixed inset-0 ${zIndexClass} flex items-end md:items-center justify-center ${
        noBackdropBlur ? 'bg-black/72' : 'bg-black/68 backdrop-blur-[3px]'
      } md:p-4 ${isReducedMotion ? '' : 'animate-sheet-backdrop'}`}
    >
      <div
        ref={sheetRef}
        data-no-swipe="true"
        data-testid={`${testId}-panel`}
        onTouchStart={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
        onPointerMove={moveDrag}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        className={`isolate w-full ${maxWidthClass} max-h-[88dvh] md:max-h-[86dvh] rounded-t-3xl md:rounded-[28px] bg-white dark:bg-[#141418] border-t md:border border-zinc-200/95 dark:border-white/[0.1] shadow-[0_-18px_50px_rgba(0,0,0,0.28)] md:shadow-2xl flex flex-col overflow-hidden text-zinc-950 dark:text-white ${
          isReducedMotion
            ? ''
            : 'animate-sheet-slide-up md:animate-sheet-modal-in'
        }`}
      >
        {/* Drag Handle + Header Zone (always draggable on mobile) */}
        <div
          data-sheet-handle="true"
          onPointerDown={(e) => startDrag(e, true)}
          className="shrink-0 select-none touch-none md:touch-auto px-5 sm:px-6 pt-3 pb-3.5 border-b border-zinc-200/80 dark:border-white/[0.08] cursor-grab active:cursor-grabbing md:cursor-default"
        >
          {/* Centered Native Drag Handle Bar (Mobile only) */}
          <div className="md:hidden flex justify-center mb-3" aria-hidden="true">
            <span className="w-10 h-1.5 rounded-full bg-zinc-300 dark:bg-white/20" />
          </div>

          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2
                id={titleId}
                className="text-lg sm:text-xl font-extrabold tracking-tight text-zinc-950 dark:text-white truncate"
              >
                {title}
              </h2>
              {subtitle && (
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                  {subtitle}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {headerAction && (
                <div onPointerDown={(e) => e.stopPropagation()}>{headerAction}</div>
              )}
              <button
                type="button"
                onClick={onClose}
                onPointerDown={(e) => e.stopPropagation()}
                aria-label={`Close ${title}`}
                className="w-9 h-9 rounded-full fl-nested flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Sheet Body (draggable only when scrolled to top) */}
        <div
          ref={bodyRef}
          onPointerDown={(e) => startDrag(e, false)}
          style={{
            paddingBottom: 'calc(20px + env(safe-area-inset-bottom, 0px))',
          }}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 sm:px-6 pt-4 md:pb-6"
        >
          {children}
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return sheetNode;
  return createPortal(sheetNode, document.body);
};
