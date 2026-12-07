import React, { useEffect, useState } from 'react';
import { useAiAssist } from '../hooks/useAiAssist';
import { useMotionPreference } from '../hooks/useMotionPreference';

interface FrameLogAssistantFABProps {
  visible: boolean;
  onOpen: () => void;
}

function isTextEditableElement(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = ((el as HTMLInputElement).type || 'text').toLowerCase();
    return !['button', 'submit', 'reset', 'checkbox', 'radio', 'file', 'range'].includes(type);
  }
  return (el as HTMLElement).isContentEditable === true;
}

/**
 * Geometric FrameLog Assistant emblem (matte frame bars + corner mark, zero gradients/sparkles/emojis).
 */
export const AssistantGeometricIcon: React.FC<{ className?: string }> = ({
  className = 'w-5 h-5',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M5 4.75H16.5C17.7426 4.75 18.75 5.75736 18.75 7V14.5C18.75 15.7426 17.7426 16.75 16.5 16.75H9.6L6.25 19.5V16.75H5C3.75736 16.75 2.75 15.7426 2.75 14.5V7C2.75 5.75736 3.75736 4.75 5 4.75Z"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinejoin="round"
    />
    <path
      d="M7.25 9.25H14.25M7.25 12.25H11.5"
      stroke="#E5F73B"
      strokeWidth="1.85"
      strokeLinecap="round"
    />
  </svg>
);

export const FrameLogAssistantFAB: React.FC<FrameLogAssistantFABProps> = ({
  visible,
  onOpen,
}) => {
  const { aiEnabled } = useAiAssist();
  const { isReducedMotion, triggerHaptic } = useMotionPreference();

  const [hasOpenDialog, setHasOpenDialog] = useState(false);
  const [keyboardOrInputActive, setKeyboardOrInputActive] = useState(false);

  // Auto-hide whenever any BottomSheet or modal dialog is open in the DOM
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const syncDialogState = () => {
      setHasOpenDialog(Boolean(document.querySelector('[role="dialog"][aria-modal="true"]')));
    };
    syncDialogState();

    const observer = new MutationObserver(syncDialogState);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['role', 'aria-modal'],
    });
    return () => observer.disconnect();
  }, []);

  // Auto-hide when an input/textarea is focused or mobile keyboard shrinks visualViewport
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;

    let focusTimer: number | null = null;
    const syncFocusAndViewport = () => {
      const focused = isTextEditableElement(document.activeElement);
      const vv = window.visualViewport;
      const mobileKeyboardLikelyOpen =
        window.innerWidth < 1024 &&
        Boolean(vv) &&
        Boolean(window.innerHeight) &&
        vv!.height < window.innerHeight * 0.78;
      setKeyboardOrInputActive(focused || mobileKeyboardLikelyOpen);
    };

    const handleFocusIn = () => {
      if (focusTimer !== null) window.clearTimeout(focusTimer);
      syncFocusAndViewport();
    };

    const handleFocusOut = () => {
      if (focusTimer !== null) window.clearTimeout(focusTimer);
      focusTimer = window.setTimeout(syncFocusAndViewport, 60);
    };

    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    window.visualViewport?.addEventListener('resize', syncFocusAndViewport);

    return () => {
      if (focusTimer !== null) window.clearTimeout(focusTimer);
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
      window.visualViewport?.removeEventListener('resize', syncFocusAndViewport);
    };
  }, []);

  if (!aiEnabled || !visible || hasOpenDialog || keyboardOrInputActive) {
    return null;
  }

  return (
    <button
      type="button"
      data-no-swipe="true"
      data-testid="framelog-assistant-fab"
      aria-label="Open FrameLog AI Assistant"
      title="FrameLog Assistant"
      style={{ touchAction: 'manipulation' }}
      onTouchStart={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        triggerHaptic(10);
        onOpen();
      }}
      className={`fixed right-4 bottom-[calc(env(safe-area-inset-bottom,0px)+92px)] lg:right-6 lg:bottom-6 z-40 w-11 h-11 rounded-full bg-[#18181B] dark:bg-[#14161A] text-white border border-[#5F6E00] dark:border-[#E5F73B]/75 shadow-[0_8px_20px_rgba(0,0,0,0.28)] dark:shadow-[0_10px_24px_rgba(0,0,0,0.55)] flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5F73B] ${
        isReducedMotion
          ? ''
          : 'transition-transform duration-150 hover:scale-105 active:scale-95'
      }`}
    >
      <AssistantGeometricIcon className="w-5 h-5" />
      <span
        aria-hidden="true"
        className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#E5F73B] border border-[#14161A]"
      />
    </button>
  );
};
