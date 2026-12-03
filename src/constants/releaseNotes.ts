export const APP_VERSION = '2.0';
export const APP_VERSION_TAG = `v${APP_VERSION}`;
export const STORAGE_KEY = 'framelog_seen_version';

export type ReleaseSlideAction = 'log' | 'wallet' | 'achievements' | 'close';

export interface ReleaseSlide {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  body: string;
  ctaLabel: string;
  action: ReleaseSlideAction;
  visualKind: 'fast-input' | 'wallet' | 'medallions' | 'efficiency';
}

export const RELEASE_SLIDES: readonly ReleaseSlide[] = [
  {
    id: 'fast-input',
    eyebrow: 'SPEED UPGRADE',
    title: 'Fast Input & Tap Pad',
    subtitle: 'Log episodes in seconds, hands-free.',
    body: 'Auto-read exact MP4/MOV lengths locally (0 MB uploaded), use Hold-to-Speak voice logging, 1-tap clipboard paste, or toggle the hidden Tap Pad.',
    ctaLabel: 'Try Fast Input',
    action: 'log',
    visualKind: 'fast-input',
  },
  {
    id: 'wallet-invoices',
    eyebrow: 'BILLING SUITE',
    title: 'Creator Wallet & Invoices',
    subtitle: 'Track real-time earnings & bill clients faster.',
    body: 'Set custom Per-Min, Per-Sec, or Per-Episode rates (with per-brand overrides) and export ready-to-send invoices in PDF, Excel, CSV, or WhatsApp.',
    ctaLabel: 'Open Wallet',
    action: 'wallet',
    visualKind: 'wallet',
  },
  {
    id: 'cinema-medallions',
    eyebrow: '3D HARDWARE',
    title: '3D Cinema Medallions',
    subtitle: 'Daily, Weekly & Monthly milestones that spin 360°.',
    body: 'Earn custom Volt Obsidian hardware badges that auto-reset every IST cycle while tracking your lifetime wins. Tap any badge to spin it in 3D.',
    ctaLabel: 'View Badges',
    action: 'achievements',
    visualKind: 'medallions',
  },
  {
    id: 'efficiency-motion',
    eyebrow: 'STUDIO ENGINE',
    title: 'First-Pass Efficiency & Native Motion',
    subtitle: 'Sharper insights & locked 60fps feel.',
    body: 'Spot high-rework brands inside Insights, enjoy finger-tracked dock motion, odometer counters, and instant offline-cached launches.',
    ctaLabel: `Explore FrameLog ${APP_VERSION_TAG}`,
    action: 'close',
    visualKind: 'efficiency',
  },
] as const;

export function hasSeenReleaseVersion(
  storedVersion: string | null | undefined,
  currentVersion: string = APP_VERSION
): boolean {
  return typeof storedVersion === 'string' && storedVersion.trim() === currentVersion;
}

export interface AutoShowWhatsNewParams {
  isSignedIn: boolean;
  isOverlayBlocked: boolean;
  storedVersion: string | null | undefined;
  currentVersion?: string;
}

export function shouldAutoShowWhatsNew({
  isSignedIn,
  isOverlayBlocked,
  storedVersion,
  currentVersion = APP_VERSION,
}: AutoShowWhatsNewParams): boolean {
  if (!isSignedIn || isOverlayBlocked) return false;
  return !hasSeenReleaseVersion(storedVersion, currentVersion);
}

export function readSeenReleaseVersion(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function markReleaseVersionSeen(version: string = APP_VERSION): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, version);
  } catch {
    // Ignore private browsing / storage quota errors
  }
}
