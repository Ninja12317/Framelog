import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_SETTINGS,
  type BillingRateConfig,
  type ExportFormat,
  type NavTab,
  type ThemeMode,
  type UserProfileSettings,
  type WorkLog,
  type WorkLogDraft,
} from './types/workLog';
import { useAuth } from './contexts/AuthContext';
import { firestoreService, generateUid } from './services/firestoreService';
import {
  registerPeriodicReminderSync,
  syncReminderState,
  triggerServiceWorkerReminderCheck,
  unregisterPeriodicReminderSync,
} from './services/reminderService';
import {
  disablePushNotifications,
  enablePushNotifications,
  subscribeToForegroundMessages,
  type ForegroundPushMessage,
} from './services/pushService';
import {
  calculateDailyStreak,
  calculateDaySummary,
  calculateMonthlySummary,
  formatMonthLabel,
  parseLocalIsoDate,
  shiftIsoDays,
  sumEpisodesDuration,
  toLocalIsoDate,
} from './utils/metrics';
import {
  formatReminderTime12h,
  resolveInitialTabFromSearch,
} from './utils/reminderLogic';
import { getIstDateIso, getYesterdayIstIso } from './utils/episodeUtils';
import { buildAssistantContextSnapshot } from './utils/assistantContext';
import {
  normalizeBillingRateConfig,
  readStoredRateConfig,
  saveStoredRateConfig,
} from './utils/earningsUtils';
import { useDynamicBrandFavicon } from './components/BrandLogo';
import { AppSplashLoader } from './components/AppSplashLoader';
import { IntroSlides } from './components/IntroSlides';
import { LandingPage } from './components/LandingPage';
import { AuthPage } from './components/AuthPage';
import { NavigationShell } from './components/NavigationShell';
import { DashboardView } from './components/DashboardView';
import {
  LogWorkView,
  type BatchLogSaveResult,
  type ToastAction,
} from './components/LogWorkView';
import { HistoryView } from './components/HistoryView';
import type { ParsedWorkLogResult } from './utils/quickTextParser';
import type { ProfileSubView } from './components/ProfileTab';
import { DeleteConfirmModal, ForegroundPushToast, ToastBanner } from './components/Modals';
import { BottomSheet } from './components/BottomSheet';
import {
  WhatsAppPreviewSheet,
  type WhatsAppPreviewPayload,
} from './components/WhatsAppPreviewSheet';
import { WhatsNewSheet } from './components/WhatsNewSheet';
import { AssistantErrorBoundary } from './components/AssistantErrorBoundary';
import { FrameLogAssistantFAB } from './components/FrameLogAssistantFAB';
import {
  markReleaseVersionSeen,
  readSeenReleaseVersion,
  shouldAutoShowWhatsNew,
  type ReleaseSlideAction,
} from './constants/releaseNotes';

const loadProfileTab = () =>
  import('./components/ProfileTab').then((m) => ({ default: m.ProfileTab }));
const loadInsightsPage = () =>
  import('./components/InsightsPage').then((m) => ({ default: m.InsightsPage }));
const loadTeamsComingSoonPage = () =>
  import('./components/TeamsComingSoonPage').then((m) => ({
    default: m.TeamsComingSoonPage,
  }));
const loadExportModal = () =>
  import('./components/ExportModal').then((m) => ({ default: m.ExportModal }));
const loadFrameLogAssistantSheet = () =>
  import('./components/FrameLogAssistantSheet').then((m) => ({
    default: m.FrameLogAssistantSheet,
  }));

const LazyProfileTab = lazy(loadProfileTab);
const LazyInsightsPage = lazy(loadInsightsPage);
const LazyTeamsComingSoonPage = lazy(loadTeamsComingSoonPage);
const LazyExportModal = lazy(loadExportModal);
const LazyFrameLogAssistantSheet = lazy(loadFrameLogAssistantSheet);

const THEME_PREF_KEY = 'framelog_theme';
const INTRO_SEEN_KEY = 'framelog_intro_seen';

function hasSeenIntro(): boolean {
  try {
    return window.localStorage.getItem(INTRO_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function markIntroSeen(): void {
  try {
    window.localStorage.setItem(INTRO_SEEN_KEY, '1');
  } catch {
    // Ignore storage quota errors
  }
}

function readStoredTheme(): ThemeMode {
  try {
    return window.localStorage.getItem(THEME_PREF_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function applyThemeToDocument(theme: ThemeMode): void {
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme === 'dark' ? '#08080A' : '#F3F4F6');
  }
  try {
    window.localStorage.setItem(THEME_PREF_KEY, theme);
  } catch {
    // Ignore storage quota errors
  }
}

function WorkspaceLoadingSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-label="Loading workspace">
      <div className="space-y-2.5">
        <div className="h-9 w-56 rounded-2xl bg-zinc-200/80 dark:bg-white/[0.06]" />
        <div className="h-4 w-72 rounded-xl bg-zinc-200/60 dark:bg-white/[0.04]" />
      </div>

      <div className="fl-card p-6 sm:p-7 space-y-5">
        <div className="flex items-center justify-between">
          <div className="h-4 w-36 rounded-lg bg-zinc-200/70 dark:bg-white/[0.06]" />
          <div className="h-8 w-16 rounded-full bg-zinc-200/70 dark:bg-white/[0.06]" />
        </div>
        <div className="h-12 w-52 rounded-2xl bg-zinc-200/80 dark:bg-white/[0.07]" />
        <div className="h-3 w-full rounded-full bg-zinc-200/70 dark:bg-white/[0.06]" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[1, 2, 3].map((k) => (
          <div key={k} className="fl-card p-5 space-y-3">
            <div className="h-3.5 w-24 rounded-lg bg-zinc-200/70 dark:bg-white/[0.06]" />
            <div className="h-8 w-28 rounded-xl bg-zinc-200/80 dark:bg-white/[0.07]" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  useDynamicBrandFavicon();

  const { user, authLoading, logout } = useAuth();

  const todayIso = useMemo(() => toLocalIsoDate(), []);
  const initialDate = useMemo(() => parseLocalIsoDate(todayIso), [todayIso]);

  const skipIntroOnStart = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const [showSplash, setShowSplash] = useState(!skipIntroOnStart);
  const [splashKey, setSplashKey] = useState(0);

  // Public screen state when logged out ('intro' on first visit, 'landing' on repeat visits, or 'auth')
  const [publicScreen, setPublicScreen] = useState<'intro' | 'landing' | 'auth'>(() =>
    hasSeenIntro() ? 'landing' : 'intro'
  );
  // Authenticated user voluntarily previewing Landing Page or Product Tour
  const [viewingLanding, setViewingLanding] = useState(false);
  const [viewingIntroOverlay, setViewingIntroOverlay] = useState(false);

  const isDevPreviewDemo = useMemo(() => {
    if (!import.meta.env.DEV || typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('previewDemo') === '1';
  }, []);

  const devPreviewLogs = useMemo<WorkLog[]>(() => {
    if (!isDevPreviewDemo) return [];
    const yestIst = getYesterdayIstIso();
    const twoDaysAgo = shiftIsoDays(todayIso, -2);
    const fourDaysAgo = shiftIsoDays(todayIso, -4);
    const sixDaysAgo = shiftIsoDays(todayIso, -6);
    const now = Date.now();
    return [
      {
        id: 'demo-1',
        date: yestIst,
        brand: 'KukuFM',
        show: 'Rahasya Nagar',
        episodes: [
          { id: 'd-ep-1', episodeNo: 'Ep 13', durationMin: 4, durationSec: 20, durationSeconds: 260 },
          { id: 'd-ep-2', episodeNo: 'Ep 14', durationMin: 5, durationSec: 15, durationSeconds: 315 },
        ],
        totalDurationSeconds: 575,
        creations: 'Ep 13 noir intro, Ep 14 alley chase, Detective dialogue lip-sync, Cliffhanger shot',
        corrections: 'Audio sync pass, Rain overlay tweak',
        extraCorrections: 'Client intro re-render',
        description: 'Delivered overnight batch.',
        createdAt: now - 86_400_000,
        updatedAt: now - 86_400_000,
      },
      {
        id: 'demo-2',
        date: twoDaysAgo,
        brand: 'Story TV',
        show: 'Mahabharat AI',
        episodes: [
          { id: 'd-ep-3', episodeNo: 'Episode 09', durationMin: 6, durationSec: 10, durationSeconds: 370 },
        ],
        totalDurationSeconds: 370,
        creations: '5',
        corrections: 'Armor lighting fix',
        extraCorrections: '',
        description: 'Clean first-pass render.',
        createdAt: now - 172_800_000,
        updatedAt: now - 172_800_000,
      },
      {
        id: 'demo-3',
        date: fourDaysAgo,
        brand: 'Pocket FM',
        show: 'Shadow Blade',
        episodes: [
          { id: 'd-ep-4', episodeNo: 'EP-7', durationMin: 3, durationSec: 45, durationSeconds: 225 },
        ],
        totalDurationSeconds: 225,
        creations: '',
        corrections: '',
        extraCorrections: '',
        description: 'Zero-revision clean episode.',
        createdAt: now - 345_600_000,
        updatedAt: now - 345_600_000,
      },
      {
        id: 'demo-4',
        date: sixDaysAgo,
        brand: 'YouTube',
        show: 'Mythic Shorts',
        episodes: [
          { id: 'd-ep-5', episodeNo: '#12', durationMin: 2, durationSec: 30, durationSeconds: 150 },
        ],
        totalDurationSeconds: 150,
        creations: 'Opening hook, Mid sequence, CTA outro',
        corrections: 'Subtitle timing',
        extraCorrections: 'Thumbnail frame swap, Aspect crop',
        description: 'Short-form cut.',
        createdAt: now - 518_400_000,
        updatedAt: now - 518_400_000,
      },
    ];
  }, [isDevPreviewDemo, todayIso]);

  const [theme, setTheme] = useState<ThemeMode>(() => readStoredTheme());
  const [logs, setLogs] = useState<WorkLog[]>(() => devPreviewLogs);
  const [settings, setSettings] = useState<UserProfileSettings>(() => ({
    ...DEFAULT_SETTINGS,
    displayName: isDevPreviewDemo ? 'Nihal' : DEFAULT_SETTINGS.displayName,
    theme: readStoredTheme(),
  }));
  const [dataLoading, setDataLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>(() =>
    typeof window !== 'undefined'
      ? resolveInitialTabFromSearch(window.location.search)
      : 'dashboard'
  );
  const [selectedYear, setSelectedYear] = useState(initialDate.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(initialDate.getMonth());
  const [selectedDateIso, setSelectedDateIso] = useState(todayIso);
  const [showWholeMonth, setShowWholeMonth] = useState(false);
  const [selectedBrand, setSelectedBrand] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [editingLog, setEditingLog] = useState<WorkLog | null>(null);
  const [whatsappPreview, setWhatsappPreview] = useState<WhatsAppPreviewPayload | null>(null);
  const [pendingDeleteLog, setPendingDeleteLog] = useState<WorkLog | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileInitialSubView, setProfileInitialSubView] = useState<ProfileSubView>(null);
  const [whatsNewOpen, setWhatsNewOpen] = useState(false);
  const whatsNewAutoCheckedRef = useRef(false);
  const [rateConfig, setRateConfig] = useState<BillingRateConfig>(() => readStoredRateConfig());
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantMounted, setAssistantMounted] = useState(false);
  const [exportModal, setExportModal] = useState<{
    open: boolean;
    format: ExportFormat;
    brand: string;
  }>({ open: false, format: 'pdf', brand: 'All' });

  const [toastState, setToastState] = useState<{
    message: string;
    action?: ToastAction;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [foregroundPush, setForegroundPush] = useState<ForegroundPushMessage | null>(null);
  const pushToastTimerRef = useRef<number | null>(null);
  const deletingRef = useRef(false);
  const batchSavingRef = useRef(false);

  // Quietly prefetch lazy secondary views during browser idle time after workspace mounts
  useEffect(() => {
    if (!user && !isDevPreviewDemo) return;
    const prefetch = () => {
      void loadProfileTab();
      void loadInsightsPage();
      void loadTeamsComingSoonPage();
      void loadExportModal();
    };
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(prefetch, { timeout: 2200 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(prefetch, 1000);
    return () => window.clearTimeout(timer);
  }, [user, isDevPreviewDemo]);

  // 1-time "What's New in FrameLog v2.0" auto-trigger (600ms after signed-in workspace mounts)
  useEffect(() => {
    const isSignedInWorkspace = Boolean(user || isDevPreviewDemo);
    const isOverlayBlocked =
      (authLoading && !isDevPreviewDemo) ||
      showSplash ||
      dataLoading ||
      viewingLanding ||
      viewingIntroOverlay;

    if (!isSignedInWorkspace || isOverlayBlocked || whatsNewAutoCheckedRef.current) {
      return;
    }

    const shouldShow = shouldAutoShowWhatsNew({
      isSignedIn: true,
      isOverlayBlocked: false,
      storedVersion: readSeenReleaseVersion(),
    });
    if (!shouldShow) {
      whatsNewAutoCheckedRef.current = true;
      return;
    }

    const timer = window.setTimeout(() => {
      whatsNewAutoCheckedRef.current = true;
      setWhatsNewOpen(true);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [
    user,
    isDevPreviewDemo,
    authLoading,
    showSplash,
    dataLoading,
    viewingLanding,
    viewingIntroOverlay,
  ]);

  const handleDismissWhatsNew = useCallback(() => {
    markReleaseVersionSeen();
    setWhatsNewOpen(false);
  }, []);

  const handleWhatsNewAction = useCallback((action: ReleaseSlideAction) => {
    markReleaseVersionSeen();
    setWhatsNewOpen(false);

    if (action === 'log') {
      setProfileOpen(false);
      setProfileInitialSubView(null);
      setActiveTab('log');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (action === 'wallet') {
      setProfileInitialSubView('wallet');
      setProfileOpen(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (action === 'achievements') {
      setProfileInitialSubView('achievements');
      setProfileOpen(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const showToast = useCallback((message: string, action?: ToastAction) => {
    setToastState({ message, action });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(
      () => {
        setToastState(null);
      },
      action ? 5500 : 3200
    );
  }, []);

  const showForegroundPush = useCallback((payload: ForegroundPushMessage) => {
    setForegroundPush(payload);
    if (pushToastTimerRef.current) {
      window.clearTimeout(pushToastTimerRef.current);
    }
    pushToastTimerRef.current = window.setTimeout(() => {
      setForegroundPush(null);
    }, 6000);
  }, []);

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (pushToastTimerRef.current) {
        window.clearTimeout(pushToastTimerRef.current);
      }
    };
  }, []);

  // Listen for foreground FCM messages while FrameLog is open and display sleek Volt Obsidian toast
  useEffect(() => {
    if (!user) return;
    return subscribeToForegroundMessages((payload) => {
      showForegroundPush(payload);
    });
  }, [user, showForegroundPush]);

  // Listen for Service Worker notificationclick navigation messages (e.g., open Log Work directly)
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const handleSwMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; tab?: NavTab } | null;
      if (data?.type === 'NAVIGATE_TAB' && data.tab) {
        setViewingLanding(false);
        setViewingIntroOverlay(false);
        setProfileOpen(false);
        if (data.tab !== 'log') setEditingLog(null);
        setActiveTab(data.tab);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => navigator.serviceWorker.removeEventListener('message', handleSwMessage);
  }, []);

  // Subscribe to real-time Firestore collections whenever an authenticated user is present
  useEffect(() => {
    if (isDevPreviewDemo) {
      setLogs(devPreviewLogs);
      setDataLoading(false);
      return;
    }
    if (!user) {
      setLogs([]);
      setSettings((prev) => ({
        ...DEFAULT_SETTINGS,
        theme: prev.theme,
      }));
      setDataLoading(false);
      setViewingLanding(false);
      setEditingLog(null);
      setPendingDeleteLog(null);
      setProfileOpen(false);
      return;
    }

    setDataLoading(true);
    setViewingLanding(false);

    let logsResolved = false;
    let settingsResolved = false;
    const markResolved = () => {
      if (logsResolved && settingsResolved) {
        setDataLoading(false);
      }
    };

    const unsubLogs = firestoreService.subscribeToWorkLogs(
      user.uid,
      (loadedLogs) => {
        setLogs(loadedLogs);
        logsResolved = true;
        markResolved();
      },
      () => {
        logsResolved = true;
        markResolved();
      }
    );

    const unsubSettings = firestoreService.subscribeToUserSettings(
      user.uid,
      {
        displayName: user.displayName,
        email: user.email,
        photoURL: user.photoURL,
      },
      (loadedSettings) => {
        setSettings(loadedSettings);
        setTheme(loadedSettings.theme);
        if (loadedSettings.billingRateConfig) {
          const normalizedRates = normalizeBillingRateConfig(loadedSettings.billingRateConfig);
          setRateConfig(normalizedRates);
          saveStoredRateConfig(normalizedRates);
        }
        settingsResolved = true;
        markResolved();
      },
      () => {
        settingsResolved = true;
        markResolved();
      }
    );

    return () => {
      unsubLogs();
      unsubSettings();
    };
  }, [user, isDevPreviewDemo, devPreviewLogs]);

  const monthlySummary = useMemo(
    () =>
      calculateMonthlySummary(
        logs,
        selectedYear,
        selectedMonth,
        settings.monthlyGoalMinutes
      ),
    [logs, selectedYear, selectedMonth, settings.monthlyGoalMinutes]
  );

  const todaySummary = useMemo(
    () => calculateDaySummary(logs, todayIso),
    [logs, todayIso]
  );

  const dailyStreak = useMemo(
    () => calculateDailyStreak(logs, todayIso),
    [logs, todayIso]
  );

  const hasLoggedToday = todaySummary.logCount > 0;
  const latestLoggedDate = useMemo(() => {
    if (hasLoggedToday) return todayIso;
    if (logs.length === 0) return null;
    let latest = logs[0].date;
    for (const log of logs) {
      if (log.date > latest) latest = log.date;
    }
    return latest;
  }, [hasLoggedToday, todayIso, logs]);

  const monthLabel = useMemo(
    () => formatMonthLabel(selectedYear, selectedMonth),
    [selectedYear, selectedMonth]
  );

  // Sync reminder state into IndexedDB whenever settings or workLogs update
  useEffect(() => {
    if (!user) return;
    void syncReminderState({
      enabled: Boolean(settings.reminderEnabled),
      time: settings.reminderTime,
      lastLoggedDate: latestLoggedDate,
      currentStreak: dailyStreak,
    });

    if (settings.reminderEnabled) {
      void registerPeriodicReminderSync();
    } else {
      void unregisterPeriodicReminderSync();
    }
  }, [user, settings.reminderEnabled, settings.reminderTime, latestLoggedDate, dailyStreak]);

  // Foreground + visibility check so the reminder fires right on time while app is open or resumed
  useEffect(() => {
    if (!user || !settings.reminderEnabled) return;

    const runCheck = () => {
      if (document.visibilityState === 'visible') {
        void triggerServiceWorkerReminderCheck();
      }
    };

    runCheck();
    const intervalId = window.setInterval(runCheck, 60_000);
    document.addEventListener('visibilitychange', runCheck);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', runCheck);
    };
  }, [user, settings.reminderEnabled, settings.reminderTime, latestLoggedDate]);

  const handleLaunchFromLanding = () => {
    if (user) {
      setViewingLanding(false);
    } else {
      markIntroSeen();
      setPublicScreen('auth');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCompleteIntro = () => {
    markIntroSeen();
    if (user) {
      setViewingIntroOverlay(false);
      setViewingLanding(false);
    } else {
      setPublicScreen('auth');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenIntroTour = () => {
    if (user) {
      setViewingIntroOverlay(true);
    } else {
      setPublicScreen('intro');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenLandingPage = () => {
    setViewingLanding(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReplayIntro = () => {
    setSplashKey((k) => k + 1);
    setShowSplash(true);
  };

  const handleToggleTheme = async () => {
    const nextTheme: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    setSettings((prev) => ({ ...prev, theme: nextTheme }));
    if (user) {
      try {
        await firestoreService.updateUserSettings(user.uid, { theme: nextTheme });
      } catch {
        // Keep local UI theme even if offline write is queued/rejected
      }
    }
  };

  const handleSaveSettings = async (patch: Partial<UserProfileSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    if (patch.theme) {
      setTheme(patch.theme);
    }
    if (!user) {
      showToast('Profile & settings saved.');
      return;
    }
    try {
      await firestoreService.updateUserSettings(user.uid, patch);
      showToast('Profile & settings saved.');
    } catch {
      showToast('Could not save settings right now. Please try again.');
    }
  };

  const handleSaveRateConfig = async (next: BillingRateConfig) => {
    const normalized = normalizeBillingRateConfig(next);
    setRateConfig(normalized);
    saveStoredRateConfig(normalized);
    setSettings((prev) => ({ ...prev, billingRateConfig: normalized }));

    if (!user) {
      showToast('Wallet pricing saved.');
      return;
    }
    try {
      await firestoreService.updateUserSettings(user.uid, { billingRateConfig: normalized });
      showToast('Wallet pricing saved.');
    } catch {
      showToast('Saved locally. Will sync when online.');
    }
  };

  const handleUpdateTargets = async (patch: {
    monthlyGoalMinutes: number;
    dailyTargetMinutes: number;
  }) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    if (!user) return;
    try {
      await firestoreService.updateUserSettings(user.uid, patch);
      showToast('Goals updated.');
    } catch {
      showToast('Could not update goals right now. Please try again.');
    }
  };

  const handleJoinTeamsWaitlist = async () => {
    setSettings((prev) => ({ ...prev, teamsWaitlist: true }));
    if (!user) return;
    try {
      await firestoreService.updateUserSettings(user.uid, { teamsWaitlist: true });
      showToast("You're on the Early Access list.");
    } catch {
      setSettings((prev) => ({ ...prev, teamsWaitlist: false }));
      showToast('Could not save your early access request right now.');
    }
  };

  const handleUpdateReminder = async (patch: {
    reminderEnabled: boolean;
    reminderTime: string;
  }) => {
    setSettings((prev) => ({
      ...prev,
      reminderEnabled: patch.reminderEnabled,
      reminderTime: patch.reminderTime,
    }));

    await syncReminderState({
      enabled: patch.reminderEnabled,
      time: patch.reminderTime,
      lastLoggedDate: latestLoggedDate,
      currentStreak: dailyStreak,
    });

    if (patch.reminderEnabled) {
      await registerPeriodicReminderSync();
    } else {
      await unregisterPeriodicReminderSync();
    }

    if (!user) return;
    try {
      await firestoreService.updateUserSettings(user.uid, patch);
      showToast(
        patch.reminderEnabled
          ? `Daily reminder set for ${formatReminderTime12h(patch.reminderTime)}.`
          : 'Daily streak reminder paused.'
      );
    } catch {
      showToast('Could not save reminder setting right now.');
    }
  };

  const handleTogglePushNotifications = async (
    enable: boolean
  ): Promise<{ ok: boolean; message?: string }> => {
    if (!user) {
      return { ok: false, message: 'Sign in to manage notifications.' };
    }

    if (enable) {
      const result = await enablePushNotifications(user.uid);
      if (result.ok) {
        setSettings((prev) => ({ ...prev, pushEnabled: true }));
        showToast(result.message);
        return { ok: true, message: result.message };
      }
      setSettings((prev) => ({ ...prev, pushEnabled: false }));
      showToast(result.message);
      return { ok: false, message: result.message };
    }

    try {
      await disablePushNotifications(user.uid);
      setSettings((prev) => ({ ...prev, pushEnabled: false }));
      showToast('Notifications turned off.');
      return { ok: true };
    } catch {
      showToast('Could not update notifications right now.');
      return { ok: false };
    }
  };

  const handleUpdateFunNudges = async (patch: {
    funNudgesEnabled: boolean;
    funNudgeCount: 4 | 5;
  }) => {
    setSettings((prev) => ({
      ...prev,
      funNudgesEnabled: patch.funNudgesEnabled,
      funNudgeCount: patch.funNudgeCount,
    }));
    if (!user) return;
    try {
      await firestoreService.updateUserSettings(user.uid, patch);
      showToast(
        patch.funNudgesEnabled
          ? `Creator nudges set to ${patch.funNudgeCount}x / day.`
          : 'Creator nudges turned off.'
      );
    } catch {
      showToast('Could not save nudge preferences right now.');
    }
  };

  const handleOpenForegroundPush = (url: string) => {
    setForegroundPush(null);
    const queryIdx = url.indexOf('?');
    const targetTab = resolveInitialTabFromSearch(queryIdx >= 0 ? url.slice(queryIdx) : '');
    setViewingLanding(false);
    setViewingIntroOverlay(false);
    setProfileOpen(false);
    if (targetTab !== 'log') setEditingLog(null);
    setActiveTab(targetTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddBrand = async (newBrand: string) => {
    const trimmed = newBrand.trim();
    if (!trimmed) return;
    const exists = settings.customBrands.some(
      (b) => b.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) return;

    const updatedBrands = [...settings.customBrands, trimmed];
    setSettings((prev) => ({ ...prev, customBrands: updatedBrands }));
    if (!user) return;
    try {
      await firestoreService.updateUserSettings(user.uid, { customBrands: updatedBrands });
      showToast(`Added "${trimmed}" to platforms.`);
    } catch {
      showToast('Could not add platform right now.');
    }
  };

  const handlePrevMonth = useCallback(() => {
    const d = new Date(selectedYear, selectedMonth - 1, 1, 12, 0, 0);
    setSelectedYear(d.getFullYear());
    setSelectedMonth(d.getMonth());
    setSelectedDateIso(toLocalIsoDate(d));
    setShowWholeMonth(true);
  }, [selectedYear, selectedMonth]);

  const handleNextMonth = useCallback(() => {
    const d = new Date(selectedYear, selectedMonth + 1, 1, 12, 0, 0);
    setSelectedYear(d.getFullYear());
    setSelectedMonth(d.getMonth());
    setSelectedDateIso(toLocalIsoDate(d));
    setShowWholeMonth(true);
  }, [selectedYear, selectedMonth]);

  const handleSelectTab = useCallback((tab: NavTab) => {
    setProfileOpen(false);
    setProfileInitialSubView(null);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleStartEditLog = useCallback((log: WorkLog) => {
    setEditingLog(log);
  }, []);

  const handleNavigateLogWork = useCallback(() => {
    setEditingLog(null);
    setActiveTab('log');
  }, []);

  const handleOpenProfile = useCallback(() => {
    setProfileInitialSubView(null);
    setProfileOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenReminderSettings = useCallback(() => {
    setProfileInitialSubView('notifications');
    setProfileOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSelectDate = useCallback((iso: string) => {
    setSelectedDateIso(iso);
    const d = parseLocalIsoDate(iso);
    setSelectedYear(d.getFullYear());
    setSelectedMonth(d.getMonth());
  }, []);

  const handleSubmitLog = async (
    draft: WorkLogDraft,
    editingId: string | null
  ): Promise<boolean> => {
    // DEV-only preview mode support (no Firestore write when previewDemo=1)
    if (!user && isDevPreviewDemo) {
      const normalizedEpisodes = draft.episodes.map((ep) => ({
        id: ep.id || generateUid('ep'),
        episodeNo: ep.episodeNo.trim(),
        durationMin: ep.durationMin,
        durationSec: ep.durationSec,
        durationSeconds: ep.durationMin * 60 + ep.durationSec,
      }));
      const totalDurationSeconds = sumEpisodesDuration(draft.episodes);
      const now = Date.now();

      if (editingId) {
        setLogs((prev) =>
          prev.map((item) =>
            item.id === editingId
              ? {
                  ...item,
                  date: draft.date,
                  brand: draft.brand.trim(),
                  show: draft.show.trim(),
                  episodes: normalizedEpisodes,
                  totalDurationSeconds,
                  creations: draft.creations.trim(),
                  corrections: draft.corrections.trim(),
                  extraCorrections: draft.extraCorrections.trim(),
                  description: draft.description.trim(),
                  updatedAt: now,
                }
              : item
          )
        );
        showToast(
          `Updated ${draft.show.trim()} (${draft.episodes.length} ${
            draft.episodes.length === 1 ? 'ep' : 'eps'
          }).`
        );
      } else {
        const created: WorkLog = {
          id: generateUid('demo'),
          date: draft.date,
          brand: draft.brand.trim(),
          show: draft.show.trim(),
          episodes: normalizedEpisodes,
          totalDurationSeconds,
          creations: draft.creations.trim(),
          corrections: draft.corrections.trim(),
          extraCorrections: draft.extraCorrections.trim(),
          description: draft.description.trim(),
          createdAt: now,
          updatedAt: now,
        };
        setLogs((prev) => [created, ...prev]);
        const loggedDate = parseLocalIsoDate(created.date);
        setSelectedYear(loggedDate.getFullYear());
        setSelectedMonth(loggedDate.getMonth());
        setSelectedDateIso(created.date);
        setShowWholeMonth(false);
        showToast(
          `Saved ${created.show} (${created.episodes.length} ${
            created.episodes.length === 1 ? 'ep' : 'eps'
          }).`
        );
      }
      return true;
    }

    if (!user) return false;
    try {
      if (editingId) {
        await firestoreService.updateWorkLog(user.uid, editingId, draft);
        showToast(
          `Updated ${draft.show.trim()} (${draft.episodes.length} ${
            draft.episodes.length === 1 ? 'ep' : 'eps'
          }).`
        );
      } else {
        const created = await firestoreService.createWorkLog(user.uid, draft);
        const loggedDate = parseLocalIsoDate(created.date);
        setSelectedYear(loggedDate.getFullYear());
        setSelectedMonth(loggedDate.getMonth());
        setSelectedDateIso(created.date);
        setShowWholeMonth(false);
        showToast(
          `Saved ${created.show} (${created.episodes.length} ${
            created.episodes.length === 1 ? 'ep' : 'eps'
          }).`
        );
      }

      return true;
    } catch {
      showToast('Could not save work log. Please check your connection and try again.');
      return false;
    }
  };

  const handleBatchCreateLogs = useCallback(
    async (entries: ParsedWorkLogResult[]): Promise<BatchLogSaveResult> => {
      if (batchSavingRef.current || entries.length === 0) {
        return { ok: false, savedIds: [], episodeCount: 0, dateCount: 0 };
      }

      const fallbackBrand = settings.customBrands[0] ?? 'KukuFM';
      const drafts: WorkLogDraft[] = [];

      for (const entry of entries) {
        const rawBrand = entry.brand?.trim() || '';
        const matchedBrand = rawBrand
          ? settings.customBrands.find(
              (b) => b.toLowerCase() === rawBrand.toLowerCase()
            ) ?? rawBrand
          : fallbackBrand;
        const showName = entry.show?.trim() || 'Untitled Show';
        const validDate =
          entry.date && /^\d{4}-\d{2}-\d{2}$/.test(entry.date)
            ? entry.date
            : todayIso;

        const episodes =
          entry.episodes.length > 0
            ? entry.episodes.map((ep, idx) => ({
                id: generateUid('ep'),
                episodeNo: ep.episodeNo.trim() || `Ep ${idx + 1}`,
                durationMin: Math.max(0, Math.min(999, Math.floor(ep.durationMin || 0))),
                durationSec: Math.max(0, Math.min(59, Math.floor(ep.durationSec || 0))),
              }))
            : [
                {
                  id: generateUid('ep'),
                  episodeNo: 'Ep 01',
                  durationMin: 0,
                  durationSec: 0,
                },
              ];

        const creations = (entry.creations ?? '').trim();
        const corrections = (entry.corrections ?? '').trim();
        const extraCorrections = (entry.extraCorrections ?? '').trim();
        const description = (entry.description ?? '').trim();

        const hasMeaningful =
          entry.episodes.length > 0 ||
          Boolean(entry.show?.trim()) ||
          Boolean(creations) ||
          Boolean(corrections) ||
          Boolean(extraCorrections) ||
          Boolean(description);

        if (!hasMeaningful) continue;

        drafts.push({
          date: validDate,
          brand: matchedBrand,
          show: showName,
          episodes,
          creations: /^0+$/.test(creations) ? '' : creations,
          corrections: /^0+$/.test(corrections) ? '' : corrections,
          extraCorrections: /^0+$/.test(extraCorrections) ? '' : extraCorrections,
          description,
        });
      }

      if (drafts.length === 0) {
        return { ok: false, savedIds: [], episodeCount: 0, dateCount: 0 };
      }

      batchSavingRef.current = true;
      try {
        const episodeCount = drafts.reduce((sum, d) => sum + d.episodes.length, 0);
        const uniqueDates = new Set(drafts.map((d) => d.date));
        const dateCount = uniqueDates.size;
        const latestDate = Array.from(uniqueDates).sort().pop() ?? todayIso;
        let savedIds: string[] = [];

        if (!user && isDevPreviewDemo) {
          const baseNow = Date.now();
          const createdRecords: WorkLog[] = drafts.map((draft, idx) => {
            const normalizedEps = draft.episodes.map((ep) => ({
              id: ep.id || generateUid('ep'),
              episodeNo: ep.episodeNo.trim(),
              durationMin: ep.durationMin,
              durationSec: ep.durationSec,
              durationSeconds: ep.durationMin * 60 + ep.durationSec,
            }));
            return {
              id: generateUid('demo'),
              date: draft.date,
              brand: draft.brand,
              show: draft.show,
              episodes: normalizedEps,
              totalDurationSeconds: sumEpisodesDuration(draft.episodes),
              creations: draft.creations,
              corrections: draft.corrections,
              extraCorrections: draft.extraCorrections,
              description: draft.description,
              createdAt: baseNow + idx,
              updatedAt: baseNow + idx,
            };
          });
          savedIds = createdRecords.map((r) => r.id);
          setLogs((prev) =>
            [...createdRecords, ...prev].sort((a, b) =>
              b.date !== a.date ? b.date.localeCompare(a.date) : b.createdAt - a.createdAt
            )
          );
        } else {
          if (!user) {
            return { ok: false, savedIds: [], episodeCount: 0, dateCount: 0 };
          }
          const createdRecords = await firestoreService.createWorkLogsBatch(
            user.uid,
            drafts
          );
          savedIds = createdRecords.map((r) => r.id);
        }

        const latestParsed = parseLocalIsoDate(latestDate);
        setSelectedYear(latestParsed.getFullYear());
        setSelectedMonth(latestParsed.getMonth());
        setSelectedDateIso(latestDate);
        setShowWholeMonth(dateCount > 1);

        const idsToUndo = [...savedIds];
        let undoTriggered = false;
        const handleUndo = () => {
          if (undoTriggered || idsToUndo.length === 0) return;
          undoTriggered = true;
          if (!user && isDevPreviewDemo) {
            const removeSet = new Set(idsToUndo);
            setLogs((prev) => prev.filter((item) => !removeSet.has(item.id)));
            showToast('Undid auto-logged entries.');
            return;
          }
          if (!user) return;
          void firestoreService
            .deleteWorkLogsBatch(user.uid, idsToUndo)
            .then(() => {
              showToast('Undid auto-logged entries.');
            })
            .catch(() => {
              undoTriggered = false;
              showToast('Could not undo auto-logged entries right now.');
            });
        };

        showToast(
          `Auto-logged ${episodeCount} ${episodeCount === 1 ? 'episode' : 'episodes'} across ${dateCount} ${dateCount === 1 ? 'date' : 'dates'}`,
          {
            label: 'Undo',
            onClick: handleUndo,
          }
        );

        return { ok: true, savedIds, episodeCount, dateCount };
      } catch {
        showToast('Could not auto-log entries. Please check your connection and try again.');
        return { ok: false, savedIds: [], episodeCount: 0, dateCount: 0 };
      } finally {
        batchSavingRef.current = false;
      }
    },
    [user, isDevPreviewDemo, settings.customBrands, todayIso, showToast]
  );

  const handleConfirmDelete = useCallback(
    async (id: string) => {
      if (deletingRef.current) return;
      deletingRef.current = true;
      try {
        if (!user && isDevPreviewDemo) {
          setLogs((prev) => prev.filter((item) => item.id !== id));
          showToast('Work log deleted.');
          return;
        }
        if (!user) return;
        await firestoreService.deleteWorkLog(user.uid, id);
        showToast('Work log deleted.');
      } catch {
        showToast('Could not delete work log right now.');
      } finally {
        deletingRef.current = false;
        setPendingDeleteLog(null);
      }
    },
    [user, isDevPreviewDemo, showToast]
  );

  const handleResetAllLogs = async () => {
    if (!user) return;
    try {
      await firestoreService.resetAllWorkLogs(user.uid);
      setSelectedBrand('All');
      setSearchQuery('');
      showToast('All work logs have been reset.');
    } catch {
      showToast('Could not reset logs right now.');
    }
  };

  const handleSignOut = async () => {
    try {
      await logout();
      setAssistantOpen(false);
      setAssistantMounted(false);
      setPublicScreen('landing');
      setActiveTab('dashboard');
      showToast('Signed out.');
    } catch {
      showToast('Could not sign out right now.');
    }
  };

  const handleOpenExportModal = useCallback((format: ExportFormat, brand = 'All') => {
    setExportModal({ open: true, format, brand });
  }, []);

  const effectiveUser = useMemo(
    () =>
      user ??
      (isDevPreviewDemo
        ? { uid: 'dev-preview', email: 'creator@framelog.app', photoURL: '' }
        : null),
    [user, isDevPreviewDemo]
  );

  const assistantContext = useMemo(
    () =>
      assistantMounted && effectiveUser
        ? buildAssistantContextSnapshot({
            logs,
            settings,
            rateConfig,
            dailyStreak,
            userEmail: effectiveUser.email ?? undefined,
            todayIso: getIstDateIso(),
          })
        : null,
    [assistantMounted, effectiveUser, logs, settings, rateConfig, dailyStreak]
  );

  const isAssistantFabVisible = Boolean(
    effectiveUser &&
      !authLoading &&
      !showSplash &&
      !dataLoading &&
      !viewingLanding &&
      !viewingIntroOverlay &&
      !assistantOpen &&
      !exportModal.open &&
      !whatsNewOpen &&
      !pendingDeleteLog &&
      !editingLog &&
      !whatsappPreview
  );

  // While Firebase Auth resolves initial session, display the Episode-Scroll Splash Loader
  if (authLoading && !isDevPreviewDemo) {
    return (
      <AppSplashLoader
        key="auth-boot"
        onComplete={() => {
          // Wait until authLoading settles before dismissing
        }}
      />
    );
  }

  return (
    <>
      {showSplash && (
        <AppSplashLoader
          key={splashKey}
          onComplete={() => setShowSplash(false)}
        />
      )}

      {!effectiveUser ? (
        publicScreen === 'intro' ? (
          <IntroSlides
            theme={theme}
            onToggleTheme={() => void handleToggleTheme()}
            onComplete={handleCompleteIntro}
          />
        ) : publicScreen === 'auth' ? (
          <AuthPage
            theme={theme}
            onToggleTheme={() => void handleToggleTheme()}
            onBackToLanding={() => {
              markIntroSeen();
              setPublicScreen('landing');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenIntro={handleOpenIntroTour}
          />
        ) : (
          <LandingPage
            theme={theme}
            onToggleTheme={() => void handleToggleTheme()}
            onLaunchApp={handleLaunchFromLanding}
            onOpenIntro={handleOpenIntroTour}
          />
        )
      ) : viewingIntroOverlay ? (
        <IntroSlides
          theme={theme}
          onToggleTheme={() => void handleToggleTheme()}
          onComplete={handleCompleteIntro}
        />
      ) : viewingLanding ? (
        <LandingPage
          theme={theme}
          onToggleTheme={() => void handleToggleTheme()}
          onLaunchApp={handleLaunchFromLanding}
          onOpenIntro={handleOpenIntroTour}
        />
      ) : (
        <>
          <NavigationShell
            activeTab={activeTab}
            onSelectTab={handleSelectTab}
            monthlySummary={monthlySummary}
            monthLabel={monthLabel}
            displayName={settings.displayName}
            photoURL={effectiveUser.photoURL || settings.photoURL}
            theme={theme}
            dailyStreak={dailyStreak}
            swipeDisabled={
              profileOpen ||
              exportModal.open ||
              whatsNewOpen ||
              assistantOpen ||
              Boolean(pendingDeleteLog) ||
              Boolean(editingLog) ||
              Boolean(whatsappPreview)
            }
            onPrevMonth={handlePrevMonth}
            onNextMonth={handleNextMonth}
            onToggleTheme={() => void handleToggleTheme()}
            onOpenProfile={handleOpenProfile}
          >
            {dataLoading ? (
              <WorkspaceLoadingSkeleton />
            ) : profileOpen ? (
              <Suspense fallback={<WorkspaceLoadingSkeleton />}>
                <LazyProfileTab
                  lastActiveTab={activeTab}
                  settings={settings}
                  rateConfig={rateConfig}
                  userEmail={effectiveUser.email ?? undefined}
                  userPhotoURL={effectiveUser.photoURL ?? undefined}
                  logs={logs}
                  initialSubView={profileInitialSubView}
                  onClearInitialSubView={() => setProfileInitialSubView(null)}
                  onBack={() => {
                    setProfileOpen(false);
                    setProfileInitialSubView(null);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onSaveSettings={handleSaveSettings}
                  onSaveRateConfig={handleSaveRateConfig}
                  onTogglePushNotifications={handleTogglePushNotifications}
                  onUpdateReminder={handleUpdateReminder}
                  onUpdateFunNudges={handleUpdateFunNudges}
                  onToggleTheme={handleToggleTheme}
                  onOpenLandingPage={handleOpenLandingPage}
                  onReplayIntro={handleReplayIntro}
                  onOpenExportModal={(fmt) => handleOpenExportModal(fmt, 'All')}
                  onOpenWhatsNew={() => setWhatsNewOpen(true)}
                  onResetAllLogs={handleResetAllLogs}
                  onSignOut={handleSignOut}
                  onNotify={showToast}
                />
              </Suspense>
            ) : (
              <>
                {activeTab === 'dashboard' && (
                  <DashboardView
                    logs={logs}
                    displayName={settings.displayName}
                    brands={settings.customBrands}
                    todayIso={todayIso}
                    selectedYear={selectedYear}
                    selectedMonth={selectedMonth}
                    selectedDateIso={selectedDateIso}
                    showWholeMonth={showWholeMonth}
                    selectedBrand={selectedBrand}
                    searchQuery={searchQuery}
                    monthlySummary={monthlySummary}
                    todaySummary={todaySummary}
                    dailyStreak={dailyStreak}
                    onOpenSettings={handleOpenProfile}
                    onSelectBrand={setSelectedBrand}
                    onSearchChange={setSearchQuery}
                    onSelectDate={handleSelectDate}
                    onToggleWholeMonth={setShowWholeMonth}
                    onNavigateLogWork={handleNavigateLogWork}
                    onEditLog={handleStartEditLog}
                    onRequestDeleteLog={setPendingDeleteLog}
                    onOpenWhatsAppPreview={setWhatsappPreview}
                    onNotify={showToast}
                  />
                )}

                {activeTab === 'log' && (
                  <LogWorkView
                    logs={logs}
                    brands={settings.customBrands}
                    todayIso={todayIso}
                    editingLog={null}
                    onAddBrand={handleAddBrand}
                    onSubmit={handleSubmitLog}
                    onBatchCreateLogs={handleBatchCreateLogs}
                    onCancel={() => {
                      setActiveTab('dashboard');
                    }}
                    onNotify={showToast}
                  />
                )}

                {activeTab === 'history' && (
                  <HistoryView
                    logs={logs}
                    brands={settings.customBrands}
                    todayIso={todayIso}
                    onNavigateLogWork={handleNavigateLogWork}
                    onEditLog={handleStartEditLog}
                    onRequestDeleteLog={setPendingDeleteLog}
                    onOpenExportModal={handleOpenExportModal}
                    onOpenWhatsAppPreview={setWhatsappPreview}
                    onNotify={showToast}
                  />
                )}

                {activeTab === 'insights' && (
                  <Suspense fallback={<WorkspaceLoadingSkeleton />}>
                    <LazyInsightsPage
                      logs={logs}
                      settings={settings}
                      rateConfig={rateConfig}
                      userUid={effectiveUser.uid}
                      todayIso={todayIso}
                      monthLabel={monthLabel}
                      dailyStreak={dailyStreak}
                      theme={theme}
                      onUpdateTargets={handleUpdateTargets}
                      onNavigateLogWork={handleNavigateLogWork}
                      onOpenReminderSettings={handleOpenReminderSettings}
                    />
                  </Suspense>
                )}

                {activeTab === 'teams' && (
                  <Suspense fallback={<WorkspaceLoadingSkeleton />}>
                    <LazyTeamsComingSoonPage
                      isWaitlisted={Boolean(settings.teamsWaitlist)}
                      onJoinWaitlist={handleJoinTeamsWaitlist}
                    />
                  </Suspense>
                )}
              </>
            )}
          </NavigationShell>

          {exportModal.open && (
            <Suspense fallback={null}>
              <LazyExportModal
                isOpen={exportModal.open}
                initialFormat={exportModal.format}
                initialBrand={exportModal.brand}
                logs={logs}
                brands={settings.customBrands}
                settings={settings}
                todayIso={todayIso}
                onClose={() => setExportModal((prev) => ({ ...prev, open: false }))}
                onExported={showToast}
              />
            </Suspense>
          )}

          <DeleteConfirmModal
            log={pendingDeleteLog}
            onCancel={() => setPendingDeleteLog(null)}
            onConfirm={handleConfirmDelete}
          />

          {/* Native Draggable Bottom Sheet: Edit Log */}
          <BottomSheet
            isOpen={Boolean(editingLog)}
            onClose={() => setEditingLog(null)}
            title="Edit Log"
            subtitle={editingLog ? `${editingLog.brand} · ${editingLog.show}` : undefined}
            maxWidthClass="md:max-w-2xl"
            testId="edit-log-sheet"
          >
            {editingLog && (
              <LogWorkView
                logs={logs}
                brands={settings.customBrands}
                todayIso={todayIso}
                editingLog={editingLog}
                inSheet
                onAddBrand={handleAddBrand}
                onSubmit={handleSubmitLog}
                onCancel={() => setEditingLog(null)}
                onCelebrationDone={() => setEditingLog(null)}
                onNotify={showToast}
              />
            )}
          </BottomSheet>

          {/* Native Draggable Bottom Sheet: WhatsApp Update Preview */}
          <WhatsAppPreviewSheet
            preview={whatsappPreview}
            onClose={() => setWhatsappPreview(null)}
            onNotify={showToast}
          />

          {/* 1-Time Swipeable Bottom Sheet: What's New in FrameLog v2.0 */}
          <WhatsNewSheet
            isOpen={whatsNewOpen}
            onClose={handleDismissWhatsNew}
            onAction={handleWhatsNewAction}
          />

          <ForegroundPushToast
            push={foregroundPush}
            onOpen={handleOpenForegroundPush}
            onDismiss={() => setForegroundPush(null)}
          />

          <ToastBanner
            message={toastState?.message ?? null}
            action={toastState?.action}
            onDismiss={() => setToastState(null)}
          />

          <AssistantErrorBoundary>
            <FrameLogAssistantFAB
              visible={isAssistantFabVisible}
              onOpen={() => {
                setAssistantMounted(true);
                setAssistantOpen(true);
              }}
            />

            {assistantMounted && assistantContext && (
              <Suspense fallback={null}>
                <LazyFrameLogAssistantSheet
                  isOpen={assistantOpen}
                  onClose={() => setAssistantOpen(false)}
                  contextSnapshot={assistantContext}
                  brands={settings.customBrands}
                  todayIso={todayIso}
                  onBatchCreateLogs={handleBatchCreateLogs}
                  onNotify={showToast}
                />
              </Suspense>
            )}
          </AssistantErrorBoundary>
        </>
      )}
    </>
  );
}
