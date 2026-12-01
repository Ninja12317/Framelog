import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  REDUCE_MOTION_STORAGE_KEY,
  parseStoredMotionPreference,
  resolveReducedMotion,
  type MotionPreferenceMode,
} from '../utils/motionPhysics';

export type { MotionPreferenceMode };

interface MotionPreferenceContextValue {
  preference: MotionPreferenceMode;
  osPrefersReduced: boolean;
  isReducedMotion: boolean;
  setPreference: (mode: MotionPreferenceMode) => void;
  toggleReducedMotion: () => void;
  triggerHaptic: (pattern: number | number[]) => void;
}

const MotionPreferenceContext = createContext<MotionPreferenceContextValue | null>(null);

function readStoredPreference(): MotionPreferenceMode {
  if (typeof window === 'undefined') return 'system';
  try {
    return parseStoredMotionPreference(window.localStorage.getItem(REDUCE_MOTION_STORAGE_KEY));
  } catch {
    return 'system';
  }
}

function readOsReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function MotionPreferenceProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPreferenceState] = useState<MotionPreferenceMode>(() =>
    readStoredPreference()
  );
  const [osPrefersReduced, setOsPrefersReduced] = useState<boolean>(() =>
    readOsReducedMotion()
  );

  // Live listener for OS-level Reduce Motion changes
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (event: MediaQueryListEvent) => {
      setOsPrefersReduced(event.matches);
    };

    setOsPrefersReduced(mediaQuery.matches);

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }

    // Fallback for older Safari
    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, []);

  const isReducedMotion = useMemo(
    () => resolveReducedMotion(preference, osPrefersReduced),
    [preference, osPrefersReduced]
  );

  // Sync data-reduced-motion="true" onto <html> so CSS rules engage immediately
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (isReducedMotion) {
      root.setAttribute('data-reduced-motion', 'true');
    } else {
      root.removeAttribute('data-reduced-motion');
    }
  }, [isReducedMotion]);

  const setPreference = useCallback((mode: MotionPreferenceMode) => {
    setPreferenceState(mode);
    try {
      window.localStorage.setItem(REDUCE_MOTION_STORAGE_KEY, mode);
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const toggleReducedMotion = useCallback(() => {
    const nextReduced = !isReducedMotion;
    // If toggling back into agreement with an active OS reduced-motion setting,
    // keep explicit preference cleanly saved while allowing 'system' reset when desired.
    const nextMode: MotionPreferenceMode = nextReduced
      ? osPrefersReduced
        ? 'system'
        : 'on'
      : 'off';
    setPreference(nextMode);
  }, [isReducedMotion, osPrefersReduced, setPreference]);

  const triggerHaptic = useCallback(
    (pattern: number | number[]) => {
      if (isReducedMotion) return;
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(pattern);
        } catch {
          // Ignore unsupported vibrate calls
        }
      }
    },
    [isReducedMotion]
  );

  const value = useMemo<MotionPreferenceContextValue>(
    () => ({
      preference,
      osPrefersReduced,
      isReducedMotion,
      setPreference,
      toggleReducedMotion,
      triggerHaptic,
    }),
    [preference, osPrefersReduced, isReducedMotion, setPreference, toggleReducedMotion, triggerHaptic]
  );

  return React.createElement(MotionPreferenceContext.Provider, { value }, children);
}

export function useMotionPreference(): MotionPreferenceContextValue {
  const ctx = useContext(MotionPreferenceContext);
  if (ctx) return ctx;
  return {
    preference: 'system',
    osPrefersReduced: false,
    isReducedMotion: false,
    setPreference: () => {},
    toggleReducedMotion: () => {},
    triggerHaptic: () => {},
  };
}
