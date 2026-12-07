import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Bell,
  BellRing,
  ChevronRight,
  Clock,
  Cpu,
  FileSpreadsheet,
  FileText,
  Globe,
  LogOut,
  Moon,
  Palette,
  Pencil,
  Play,
  Plus,
  Sparkles,
  Sun,
  UserCog,
  Wallet,
  Wind,
  X,
} from 'lucide-react';
import type {
  BillingRateConfig,
  ExportFormat,
  NavTab,
  UserProfileSettings,
  WorkLog,
} from '../types/workLog';
import { APP_VERSION } from '../config/appConfig';
import {
  getNotificationPermissionState,
  requestNotificationPermission,
  type NotificationPermissionState,
} from '../services/reminderService';
import {
  DEFAULT_REMINDER_TIME,
  normalizeReminderTime,
} from '../utils/reminderLogic';
import {
  calculateAchievements,
  formatTotalLoggedCompact,
} from '../utils/achievements';
import {
  calculateWalletSummary,
  formatCurrency,
} from '../utils/earningsUtils';
import { getIstDateIso } from '../utils/episodeUtils';
import { useMotionPreference } from '../hooks/useMotionPreference';
import { useAiAssist } from '../hooks/useAiAssist';
import { PWAInstallAction } from './NavigationShell';
import { BottomSheet } from './BottomSheet';
import { BadgeEmblem } from './BadgeEmblem';
import { CreatorTierBadge3D } from './CreatorTierBadge3D';
import {
  SecretVaultPreviewSheet,
  VaultLockIcon,
} from './SecretVaultPreviewSheet';

const loadAchievementsSheet = () =>
  import('./AchievementsSheet').then((m) => ({ default: m.AchievementsSheet }));
const loadWalletSheet = () =>
  import('./WalletSheet').then((m) => ({ default: m.WalletSheet }));
const loadInvoiceGeneratorSheet = () =>
  import('./InvoiceGeneratorSheet').then((m) => ({ default: m.InvoiceGeneratorSheet }));

const LazyAchievementsSheet = lazy(loadAchievementsSheet);
const LazyWalletSheet = lazy(loadWalletSheet);
const LazyInvoiceGeneratorSheet = lazy(loadInvoiceGeneratorSheet);

export type ProfileSubView =
  | null
  | 'wallet'
  | 'invoice'
  | 'achievements'
  | 'secret_vault'
  | 'notifications'
  | 'appearance'
  | 'account'
  | 'edit_profile';

const TAB_LABELS: Record<NavTab, string> = {
  dashboard: 'Dashboard',
  log: 'Log Work',
  history: 'History',
  insights: 'Insights',
  teams: 'Teams',
};

interface ProfileTabProps {
  lastActiveTab: NavTab;
  settings: UserProfileSettings;
  rateConfig: BillingRateConfig;
  userEmail?: string;
  userPhotoURL?: string;
  logs: WorkLog[];
  initialSubView?: ProfileSubView;
  onClearInitialSubView?: () => void;
  onBack: () => void;
  onSaveSettings: (patch: Partial<UserProfileSettings>) => Promise<void>;
  onSaveRateConfig: (next: BillingRateConfig) => Promise<void>;
  onTogglePushNotifications: (enable: boolean) => Promise<{ ok: boolean; message?: string }>;
  onUpdateReminder: (patch: { reminderEnabled: boolean; reminderTime: string }) => Promise<void>;
  onUpdateFunNudges: (patch: { funNudgesEnabled: boolean; funNudgeCount: 4 | 5 }) => Promise<void>;
  onToggleTheme: () => Promise<void>;
  onOpenLandingPage: () => void;
  onReplayIntro: () => void;
  onOpenExportModal: (format: ExportFormat) => void;
  onOpenWhatsNew: () => void;
  onResetAllLogs: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onNotify: (message: string) => void;
}

export const ProfileTab: React.FC<ProfileTabProps> = ({
  lastActiveTab,
  settings,
  rateConfig,
  userEmail,
  userPhotoURL,
  logs,
  initialSubView = null,
  onClearInitialSubView,
  onBack,
  onSaveSettings,
  onSaveRateConfig,
  onTogglePushNotifications,
  onUpdateReminder,
  onUpdateFunNudges,
  onToggleTheme,
  onOpenLandingPage,
  onReplayIntro,
  onOpenExportModal,
  onOpenWhatsNew,
  onResetAllLogs,
  onSignOut,
  onNotify,
}) => {
  const {
    preference: motionPreference,
    osPrefersReduced,
    isReducedMotion,
    toggleReducedMotion,
    setPreference: setMotionPreference,
    triggerHaptic,
  } = useMotionPreference();
  const { aiEnabled, setAiEnabled } = useAiAssist();

  const todayIstIso = useMemo(() => getIstDateIso(), []);
  const [activeSheet, setActiveSheet] = useState<ProfileSubView>(initialSubView);
  const [avatarFailed, setAvatarFailed] = useState(false);

  // Edit profile form state
  const [displayName, setDisplayName] = useState(settings.displayName);
  const [roleTitle, setRoleTitle] = useState(settings.roleTitle);
  const [bioDescription, setBioDescription] = useState(settings.bioDescription);
  const [goalHours, setGoalHours] = useState(
    String(Math.round((settings.monthlyGoalMinutes / 60) * 10) / 10)
  );
  const [dailyTargetMin, setDailyTargetMin] = useState(String(settings.dailyTargetMinutes));
  const [brands, setBrands] = useState<string[]>(settings.customBrands);
  const [newBrand, setNewBrand] = useState('');

  // Notifications state
  const [pushEnabled, setPushEnabled] = useState(Boolean(settings.pushEnabled));
  const [reminderEnabled, setReminderEnabled] = useState(Boolean(settings.reminderEnabled));
  const [reminderTime, setReminderTime] = useState(
    normalizeReminderTime(settings.reminderTime || DEFAULT_REMINDER_TIME)
  );
  const [funNudgesEnabled, setFunNudgesEnabled] = useState(Boolean(settings.funNudgesEnabled));
  const [funNudgeCount, setFunNudgeCount] = useState<4 | 5>(
    settings.funNudgeCount === 5 ? 5 : 4
  );
  const [notifPermission, setNotifPermission] = useState<NotificationPermissionState>(() =>
    getNotificationPermissionState()
  );
  const [pushBusy, setPushBusy] = useState(false);
  const [reminderBusy, setReminderBusy] = useState(false);

  // Account & save guards
  const [confirmResetLogs, setConfirmResetLogs] = useState(false);
  const [resettingLogs, setResettingLogs] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  // Quietly prefetch Profile sheet chunks during browser idle time
  useEffect(() => {
    const prefetch = () => {
      void loadWalletSheet();
      void loadInvoiceGeneratorSheet();
      void loadAchievementsSheet();
    };
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(prefetch, { timeout: 1800 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(prefetch, 600);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (initialSubView) {
      setActiveSheet(initialSubView);
      onClearInitialSubView?.();
    }
  }, [initialSubView, onClearInitialSubView]);

  useEffect(() => {
    setDisplayName(settings.displayName);
    setRoleTitle(settings.roleTitle);
    setBioDescription(settings.bioDescription);
    setGoalHours(String(Math.round((settings.monthlyGoalMinutes / 60) * 10) / 10));
    setDailyTargetMin(String(settings.dailyTargetMinutes));
    setBrands(settings.customBrands);
    setPushEnabled(Boolean(settings.pushEnabled));
    setReminderEnabled(Boolean(settings.reminderEnabled));
    setReminderTime(normalizeReminderTime(settings.reminderTime || DEFAULT_REMINDER_TIME));
    setFunNudgesEnabled(Boolean(settings.funNudgesEnabled));
    setFunNudgeCount(settings.funNudgeCount === 5 ? 5 : 4);
    setNotifPermission(getNotificationPermissionState());
    setAvatarFailed(false);
  }, [settings]);

  const achievements = useMemo(
    () => calculateAchievements(logs, todayIstIso),
    [logs, todayIstIso]
  );

  const walletSummary = useMemo(
    () => calculateWalletSummary(logs, rateConfig, todayIstIso),
    [logs, rateConfig, todayIstIso]
  );

  const effectivePhoto = userPhotoURL || settings.photoURL || '';
  const effectiveEmail = userEmail || settings.email || '';

  const initials = useMemo(() => {
    const parts = (settings.displayName || 'CR').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'CR';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }, [settings.displayName]);

  const walletPillLabel = walletSummary.hasRate
    ? formatCurrency(walletSummary.thisMonthEarnings, rateConfig.currency)
    : 'Set Rate';

  const notifPillLabel = pushEnabled || reminderEnabled ? 'Active' : 'Off';

  const handleToggleMasterPush = async () => {
    if (pushBusy) return;
    setPushBusy(true);
    try {
      const next = !pushEnabled;
      const result = await onTogglePushNotifications(next);
      setNotifPermission(getNotificationPermissionState());
      setPushEnabled(result.ok ? next : false);
    } finally {
      setPushBusy(false);
    }
  };

  const handleToggleReminder = async () => {
    if (reminderBusy) return;
    setReminderBusy(true);
    try {
      if (!reminderEnabled) {
        const perm = await requestNotificationPermission();
        setNotifPermission(perm);
        if (perm !== 'granted') {
          setReminderEnabled(false);
          return;
        }
        setReminderEnabled(true);
        await onUpdateReminder({ reminderEnabled: true, reminderTime });
      } else {
        setReminderEnabled(false);
        await onUpdateReminder({ reminderEnabled: false, reminderTime });
      }
    } finally {
      setReminderBusy(false);
    }
  };

  const handleReminderTimeChange = async (nextTime: string) => {
    const safe = normalizeReminderTime(nextTime);
    setReminderTime(safe);
    await onUpdateReminder({ reminderEnabled, reminderTime: safe });
  };

  const handleToggleFunNudges = async () => {
    const next = !funNudgesEnabled;
    setFunNudgesEnabled(next);
    await onUpdateFunNudges({ funNudgesEnabled: next, funNudgeCount });
  };

  const handleSelectFunNudgeCount = async (count: 4 | 5) => {
    if (count === funNudgeCount) return;
    setFunNudgeCount(count);
    await onUpdateFunNudges({ funNudgesEnabled, funNudgeCount: count });
  };

  const handleAddBrandLocal = () => {
    const trimmed = newBrand.trim();
    if (!trimmed) return;
    if (brands.some((b) => b.toLowerCase() === trimmed.toLowerCase())) {
      setNewBrand('');
      return;
    }
    setBrands((prev) => [...prev, trimmed]);
    setNewBrand('');
  };

  const handleRemoveBrandLocal = (target: string) => {
    if (brands.length <= 1) return;
    setBrands((prev) => prev.filter((b) => b !== target));
  };

  const handleSubmitProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingProfile) return;
    setSavingProfile(true);
    try {
      const parsedHours = Number.parseFloat(goalHours);
      const safeMonthlyMin =
        Number.isFinite(parsedHours) && parsedHours >= 1
          ? Math.round(Math.min(500, parsedHours) * 60)
          : settings.monthlyGoalMinutes;

      const parsedDaily = Number.parseInt(dailyTargetMin, 10);
      const safeDailyMin =
        Number.isFinite(parsedDaily) && parsedDaily >= 5
          ? Math.min(720, parsedDaily)
          : settings.dailyTargetMinutes;

      await onSaveSettings({
        displayName: displayName.trim() || 'Creator',
        roleTitle: roleTitle.trim() || 'AI Video Episode Producer',
        bioDescription: bioDescription.trim(),
        monthlyGoalMinutes: safeMonthlyMin,
        dailyTargetMinutes: safeDailyMin,
        customBrands: brands,
      });
      setActiveSheet(null);
    } finally {
      setSavingProfile(false);
    }
  };

  const menuItems: Array<{
    id: Exclude<ProfileSubView, null | 'edit_profile'> | 'whats_new';
    title: string;
    subtitle: string;
    pill?: string;
    pillHighlight?: boolean;
    pillVoltOutline?: boolean;
    icon: React.FC<{ className?: string }>;
  }> = [
    {
      id: 'wallet',
      title: 'Wallet & Earnings',
      subtitle: 'Custom rates & real-time balance',
      pill: walletPillLabel,
      pillHighlight: walletSummary.hasRate,
      icon: Wallet,
    },
    {
      id: 'invoice',
      title: 'Invoice Generator',
      subtitle: 'PDF · Excel · CSV · WhatsApp',
      icon: FileText,
    },
    {
      id: 'achievements',
      title: 'Achievement Badges & Milestones',
      subtitle: 'Daily, weekly, monthly & all-time',
      pill: `${achievements.unlockedCount} / ${achievements.totalCount} Unlocked`,
      pillHighlight: achievements.unlockedCount > 0,
      icon: Award,
    },
    {
      id: 'secret_vault',
      title: 'Secret Vault',
      subtitle: 'Encrypted clips, images & AI prompts',
      pill: 'Coming Soon',
      pillVoltOutline: true,
      icon: VaultLockIcon,
    },
    {
      id: 'notifications',
      title: 'Notifications & Daily Reminders',
      subtitle: 'Push alerts, streak reminder & nudges',
      pill: notifPillLabel,
      icon: Bell,
    },
    {
      id: 'appearance',
      title: 'Appearance & Reduce Motion',
      subtitle: 'Theme, motion preference & PWA',
      pill: settings.theme === 'dark' ? 'Dark' : 'Light',
      icon: Palette,
    },
    {
      id: 'whats_new',
      title: "What's New",
      subtitle: `Release highlights & ${APP_VERSION} upgrades`,
      pill: APP_VERSION,
      pillHighlight: true,
      icon: Sparkles,
    },
    {
      id: 'account',
      title: 'Account & Data',
      subtitle: 'Profile targets, reports, sign out & credits',
      pill: `${logs.length} ${logs.length === 1 ? 'log' : 'logs'}`,
      icon: UserCog,
    },
  ];

  return (
    <div data-testid="profile-tab-view" className="max-w-3xl mx-auto space-y-5">
      {/* Crisp Back / Return Control */}
      <header className="flex items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to {TAB_LABELS[lastActiveTab]}</span>
          </button>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-950 dark:text-white leading-tight">
            Profile &amp; Settings
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setActiveSheet('edit_profile')}
          aria-label="Edit creator profile and targets"
          className="h-9 px-3.5 rounded-full fl-nested hover:border-zinc-400 dark:hover:border-[#E5F73B]/60 inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer shrink-0"
        >
          <Pencil className="w-3.5 h-3.5 text-[#5F6E00] dark:text-[#E5F73B]" aria-hidden="true" />
          <span>Edit</span>
        </button>
      </header>

      {/* Compact Creator Header + Live Milestone Progress Bar + Mini Badges Strip */}
      <section className="fl-card p-5 space-y-4">
        {/* Identity Row */}
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-14 h-14 rounded-full p-0.5 ring-2 ring-[#E5F73B] bg-[#111114] dark:bg-[#1D1D23] text-white font-bold text-base flex items-center justify-center overflow-hidden shrink-0">
            {effectivePhoto && !avatarFailed ? (
              <img
                src={effectivePhoto}
                alt={settings.displayName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="w-full h-full rounded-full object-cover"
              />
            ) : (
              <span>{initials}</span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-extrabold tracking-tight text-zinc-950 dark:text-white truncate">
              {settings.displayName}
            </h2>
            <div className="mt-1.5">
              <CreatorTierBadge3D
                tierName={achievements.creatorTier}
                totalLoggedSeconds={achievements.totalLoggedSeconds}
                unlockedCount={achievements.unlockedCount}
                totalBadgesCount={achievements.totalCount}
              />
            </div>
            {effectiveEmail && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-2">
                {effectiveEmail}
              </p>
            )}
            <p className="text-xs font-mono font-semibold text-zinc-700 dark:text-zinc-300 mt-1 tabular-nums">
              Total Logged:{' '}
              <span className="font-bold text-[#5C6600] dark:text-[#E5F73B]">
                {formatTotalLoggedCompact(achievements.totalLoggedSeconds)}
              </span>
            </p>
          </div>
        </div>

        {/* Next Milestone Progress Bar */}
        <div
          data-testid="next-milestone-bar"
          className="pt-3.5 border-t border-zinc-200/80 dark:border-white/[0.08] space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 leading-snug">
              {achievements.nextMilestone.headline}
            </p>
            <span className="font-mono text-xs font-extrabold text-[#5F6E00] dark:text-[#E5F73B] tabular-nums shrink-0">
              {achievements.nextMilestone.progressPercent}%
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full hatched-track bg-zinc-200/70 dark:bg-white/[0.05] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#6D7A00] dark:bg-[#E5F73B] transition-all duration-300"
              style={{
                width: `${
                  achievements.nextMilestone.progressPercent > 0
                    ? Math.max(4, achievements.nextMilestone.progressPercent)
                    : 0
                }%`,
              }}
            />
          </div>
        </div>

        {/* Compact 1-Row Mini Preview Strip of up to 4 Recent Unlocked Badges */}
        <button
          type="button"
          onClick={() => setActiveSheet('achievements')}
          data-testid="mini-badges-strip"
          className="w-full text-left pt-2 flex items-center justify-between gap-2 group cursor-pointer"
        >
          {achievements.recentUnlocked.length > 0 ? (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar min-w-0">
              {achievements.recentUnlocked.map((badge) => (
                <span
                  key={badge.id}
                  data-mini-badge-id={badge.id}
                  className="inline-flex items-center gap-1.5 h-8 pl-1.5 pr-2.5 rounded-full bg-[#E5F73B]/18 dark:bg-[#E5F73B]/12 border border-[#7D8C00]/30 dark:border-[#E5F73B]/35 text-[11px] font-bold text-zinc-900 dark:text-[#E5F73B] whitespace-nowrap shrink-0"
                >
                  <BadgeEmblem
                    badgeId={badge.id}
                    unlocked={badge.unlocked}
                    progressPercent={badge.progressPercent}
                    size={22}
                    animateOnMount={false}
                    disableSheen
                  />
                  <span>{badge.title}</span>
                  {badge.timesEarned > 1 && (
                    <span className="font-mono text-[10px] opacity-80">
                      ×{badge.timesEarned}
                    </span>
                  )}
                </span>
              ))}
            </div>
          ) : (
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              Log your first 5 mins to unlock Daily Warmup
            </span>
          )}
          <ChevronRight
            className="w-4 h-4 text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-[#E5F73B] shrink-0 transition-colors"
            aria-hidden="true"
          />
        </button>
      </section>

      {/* Clean Button-Row Menu (Zero Wall-of-Forms Clutter) */}
      <section aria-label="Profile and settings menu" className="fl-card p-2 sm:p-2.5 divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
        {menuItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`profile-menu-${item.id}`}
              onClick={() => {
                if (item.id === 'whats_new') {
                  onOpenWhatsNew();
                  return;
                }
                setActiveSheet(item.id);
              }}
              className="w-full px-3 sm:px-3.5 py-3.5 first:rounded-t-[20px] hover:bg-zinc-50 dark:hover:bg-white/[0.035] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer group"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <span className="w-10 h-10 rounded-2xl bg-[#111114] dark:bg-[#E5F73B]/12 text-[#E5F73B] border border-zinc-800 dark:border-[#E5F73B]/20 flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-zinc-950 dark:text-white leading-snug">
                    {item.title}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                    {item.subtitle}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {item.pill && (
                  <span
                    className={`px-2 py-0.5 rounded-full font-mono text-[11px] font-bold tabular-nums whitespace-nowrap ${
                      item.pillHighlight
                        ? 'bg-[#E5F73B] text-[#09090B]'
                        : item.pillVoltOutline
                        ? 'bg-[#5F6E00]/10 dark:bg-[#E5F73B]/10 border border-[#5F6E00]/45 dark:border-[#E5F73B]/45 text-[#4E5A00] dark:text-[#E5F73B]'
                        : 'fl-nested text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    {item.pill}
                  </span>
                )}
                <ChevronRight
                  className="w-4 h-4 text-zinc-400 group-hover:text-zinc-950 dark:group-hover:text-[#E5F73B] transition-colors"
                  aria-hidden="true"
                />
              </div>
            </button>
          );
        })}

        {/* Master AI Assist Switch Row */}
        <div
          data-testid="profile-ai-assist-row"
          className="px-3 sm:px-3.5 py-3.5 rounded-b-[20px] flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <span className="w-10 h-10 rounded-2xl bg-[#111114] dark:bg-[#E5F73B]/12 text-[#E5F73B] border border-zinc-800 dark:border-[#E5F73B]/20 flex items-center justify-center shrink-0">
              <Cpu className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-zinc-950 dark:text-white leading-snug">
                AI Assist
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                Screenshot-to-Log, Hinglish parse, Coach &amp; Polish
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={aiEnabled}
            aria-label="Enable AI Assist"
            data-testid="profile-ai-assist-switch"
            onClick={() => {
              const next = !aiEnabled;
              setAiEnabled(next);
              triggerHaptic(8);
              onNotify(next ? 'AI Assist enabled' : 'AI Assist turned off (local mode)');
            }}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
              aiEnabled
                ? 'bg-[#E5F73B] border-[#E5F73B]'
                : 'bg-zinc-300 dark:bg-[#23232A] border-zinc-300 dark:border-white/15'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full shadow-sm transition-transform ${
                aiEnabled
                  ? 'translate-x-6 bg-[#09090B]'
                  : 'translate-x-1 bg-white dark:bg-zinc-400'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Subtle Footer Credit */}
      <footer className="px-2 pt-1 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
        <span className="font-mono font-semibold">FrameLog {APP_VERSION}</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[#E5F73B]" aria-hidden="true" />
          <span>Built by Nihal Pawar</span>
        </span>
      </footer>

      {/* Secret Vault — Coming Soon Preview Sheet */}
      <SecretVaultPreviewSheet
        isOpen={activeSheet === 'secret_vault'}
        onClose={() => setActiveSheet(null)}
      />

      {/* 1. Wallet & Earnings BottomSheet (Lazy-loaded) */}
      {activeSheet === 'wallet' && (
        <Suspense fallback={null}>
          <LazyWalletSheet
            isOpen={activeSheet === 'wallet'}
            onClose={() => setActiveSheet(null)}
            logs={logs}
            brands={settings.customBrands}
            todayIso={todayIstIso}
            rateConfig={rateConfig}
            onSaveRateConfig={onSaveRateConfig}
            onOpenInvoiceGenerator={() => setActiveSheet('invoice')}
          />
        </Suspense>
      )}

      {/* 2. Invoice Generator BottomSheet (Lazy-loaded) */}
      {activeSheet === 'invoice' && (
        <Suspense fallback={null}>
          <LazyInvoiceGeneratorSheet
            isOpen={activeSheet === 'invoice'}
            onClose={() => setActiveSheet(null)}
            logs={logs}
            brands={settings.customBrands}
            displayName={settings.displayName}
            todayIso={todayIstIso}
            rateConfig={rateConfig}
            onSavePaymentNote={(note) => {
              void onSaveRateConfig({ ...rateConfig, upiOrPaymentNote: note });
            }}
            onNotify={onNotify}
          />
        </Suspense>
      )}

      {/* 3. Achievement Badges & Milestones BottomSheet (Lazy-loaded) */}
      {activeSheet === 'achievements' && (
        <Suspense fallback={null}>
          <LazyAchievementsSheet
            isOpen={activeSheet === 'achievements'}
            onClose={() => setActiveSheet(null)}
            summary={achievements}
          />
        </Suspense>
      )}

      {/* 4. Notifications & Daily Reminders BottomSheet */}
      <BottomSheet
        isOpen={activeSheet === 'notifications'}
        onClose={() => setActiveSheet(null)}
        title="Notifications & Reminders"
        subtitle="Stay consistent with push alerts & streak reminders"
        maxWidthClass="md:max-w-lg"
        testId="notifications-sheet"
      >
        <div className="space-y-4">
          <div className="rounded-[22px] p-4 bg-zinc-50 dark:bg-gradient-to-b dark:from-[#1B1B20] dark:to-[#131316] border border-zinc-200/90 dark:border-white/[0.08] space-y-4">
            {/* Master Push Toggle */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-[#111114] dark:bg-[#E5F73B]/12 text-[#E5F73B] border border-zinc-800 dark:border-[#E5F73B]/25 flex items-center justify-center shrink-0">
                  {pushEnabled ? (
                    <BellRing className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Bell className="w-4 h-4" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-zinc-950 dark:text-white">
                    Push Notifications
                  </h4>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Stay on track with reminders and updates
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={pushEnabled}
                aria-label="Enable notifications"
                disabled={pushBusy}
                onClick={() => void handleToggleMasterPush()}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-50 ${
                  pushEnabled
                    ? 'bg-[#E5F73B] border-[#E5F73B]'
                    : 'bg-zinc-300 dark:bg-[#23232A] border-zinc-300 dark:border-white/15'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full shadow-sm transition-transform ${
                    pushEnabled
                      ? 'translate-x-6 bg-[#09090B]'
                      : 'translate-x-1 bg-white dark:bg-zinc-400'
                  }`}
                />
              </button>
            </div>

            {notifPermission === 'denied' && (
              <p className="rounded-2xl px-3.5 py-2.5 bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-300">
                Notifications are blocked in your device settings
              </p>
            )}

            {/* Daily Streak Reminder */}
            <div className="pt-3.5 border-t border-zinc-200/80 dark:border-white/[0.07] space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h4 className="text-xs font-bold text-zinc-950 dark:text-white">
                  Daily Streak Reminder
                </h4>

                <button
                  type="button"
                  role="switch"
                  aria-checked={reminderEnabled}
                  aria-label="Enable daily streak reminder"
                  disabled={reminderBusy}
                  onClick={() => void handleToggleReminder()}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-50 ${
                    reminderEnabled
                      ? 'bg-[#E5F73B] border-[#E5F73B]'
                      : 'bg-zinc-300 dark:bg-[#23232A] border-zinc-300 dark:border-white/15'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full shadow-sm transition-transform ${
                      reminderEnabled
                        ? 'translate-x-5 bg-[#09090B]'
                        : 'translate-x-1 bg-white dark:bg-zinc-400'
                    }`}
                  />
                </button>
              </div>

              <div>
                <label
                  htmlFor="profile-reminder-time"
                  className="block text-[11px] uppercase tracking-wider font-semibold text-zinc-500 dark:text-zinc-400 mb-1"
                >
                  Reminder Time
                </label>
                <div className="relative">
                  <Clock
                    className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="profile-reminder-time"
                    type="time"
                    value={reminderTime}
                    onChange={(e) => void handleReminderTimeChange(e.target.value)}
                    className="w-full h-11 pl-10 pr-3.5 rounded-[18px] fl-nested font-mono text-[16px] sm:text-sm font-bold text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
                  />
                </div>
              </div>
            </div>

            {/* Daily Creator Nudges */}
            <div className="pt-3.5 border-t border-zinc-200/80 dark:border-white/[0.07] space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <Sparkles
                    className="w-4 h-4 text-[#5C6600] dark:text-[#E5F73B] shrink-0"
                    aria-hidden="true"
                  />
                  <h4 className="text-xs font-bold text-zinc-950 dark:text-white">
                    Daily Creator Nudges
                  </h4>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={funNudgesEnabled}
                  aria-label="Enable daily creator nudges"
                  onClick={() => void handleToggleFunNudges()}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                    funNudgesEnabled
                      ? 'bg-[#E5F73B] border-[#E5F73B]'
                      : 'bg-zinc-300 dark:bg-[#23232A] border-zinc-300 dark:border-white/15'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full shadow-sm transition-transform ${
                      funNudgesEnabled
                        ? 'translate-x-5 bg-[#09090B]'
                        : 'translate-x-1 bg-white dark:bg-zinc-400'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                  Frequency
                </span>
                <div
                  role="group"
                  aria-label="Daily creator nudge frequency"
                  className="inline-flex items-center p-1 rounded-full fl-nested gap-1"
                >
                  {([4, 5] as const).map((count) => {
                    const active = funNudgeCount === count;
                    return (
                      <button
                        key={count}
                        type="button"
                        disabled={!funNudgesEnabled}
                        aria-pressed={active}
                        onClick={() => void handleSelectFunNudgeCount(count)}
                        className={`h-7 px-3 rounded-full text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-40 ${
                          active
                            ? 'bg-[#E5F73B] text-[#09090B]'
                            : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                        }`}
                      >
                        {count}x / day
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </BottomSheet>

      {/* 5. Appearance & Reduce Motion BottomSheet */}
      <BottomSheet
        isOpen={activeSheet === 'appearance'}
        onClose={() => setActiveSheet(null)}
        title="Appearance & Motion"
        subtitle="Volt Obsidian theme, Reduce Motion & PWA"
        maxWidthClass="md:max-w-lg"
        testId="appearance-sheet"
      >
        <div className="space-y-3.5">
          <button
            type="button"
            onClick={() => void onToggleTheme()}
            className="w-full h-12 px-4 rounded-full fl-nested hover:border-zinc-400 dark:hover:border-white/20 flex items-center justify-center gap-2 text-xs sm:text-sm font-bold text-zinc-900 dark:text-zinc-100 transition-colors cursor-pointer"
          >
            {settings.theme === 'dark' ? (
              <>
                <Sun className="w-4 h-4 text-[#E5F73B]" aria-hidden="true" />
                <span>Switch to Light Mode</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4" aria-hidden="true" />
                <span>Switch to Dark Mode</span>
              </>
            )}
          </button>

          {/* Reduce Motion Toggle */}
          <div className="rounded-[22px] p-4 bg-zinc-50 dark:bg-gradient-to-b dark:from-[#1B1B20] dark:to-[#131316] border border-zinc-200/90 dark:border-white/[0.08]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-2xl bg-[#111114] dark:bg-[#E5F73B]/12 text-[#E5F73B] border border-zinc-800 dark:border-[#E5F73B]/25 flex items-center justify-center shrink-0 mt-0.5">
                  <Wind className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-zinc-950 dark:text-white">
                    Reduce Motion
                  </h4>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                    Turn off animations and haptic feedback. Automatically turns on when your device has Reduce Motion enabled.
                  </p>
                  {osPrefersReduced && motionPreference === 'system' && (
                    <p
                      data-testid="reduce-motion-system-caption"
                      className="mt-1.5 text-[11px] font-semibold text-[#5F6E00] dark:text-[#E5F73B]"
                    >
                      Following device setting
                    </p>
                  )}
                  {osPrefersReduced && motionPreference !== 'system' && (
                    <button
                      type="button"
                      onClick={() => setMotionPreference('system')}
                      className="mt-1.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 underline hover:text-zinc-950 dark:hover:text-[#E5F73B] cursor-pointer"
                    >
                      Follow device setting
                    </button>
                  )}
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={isReducedMotion}
                aria-label="Reduce Motion"
                data-testid="reduce-motion-switch"
                onClick={toggleReducedMotion}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer mt-0.5 ${
                  isReducedMotion
                    ? 'bg-[#E5F73B] border-[#E5F73B]'
                    : 'bg-zinc-300 dark:bg-[#23232A] border-zinc-300 dark:border-white/15'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full shadow-sm transition-transform ${
                    isReducedMotion
                      ? 'translate-x-6 bg-[#09090B]'
                      : 'translate-x-1 bg-white dark:bg-zinc-400'
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setActiveSheet(null);
                onOpenLandingPage();
              }}
              className="h-11 px-4 rounded-full fl-nested hover:border-zinc-400 dark:hover:border-white/20 flex items-center justify-center gap-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer"
            >
              <Globe className="w-4 h-4 text-[#7A8700] dark:text-[#E5F73B]" aria-hidden="true" />
              <span>View Landing Page</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveSheet(null);
                onReplayIntro();
              }}
              className="h-11 px-4 rounded-full fl-nested hover:border-zinc-400 dark:hover:border-white/20 flex items-center justify-center gap-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 text-[#7A8700] dark:text-[#E5F73B]" aria-hidden="true" />
              <span>Replay Intro Animation</span>
            </button>
          </div>

          <PWAInstallAction />
        </div>
      </BottomSheet>

      {/* 6. Account & Data BottomSheet */}
      <BottomSheet
        isOpen={activeSheet === 'account'}
        onClose={() => {
          setConfirmResetLogs(false);
          setActiveSheet(null);
        }}
        title="Account & Data"
        subtitle={effectiveEmail || 'Creator account & production backups'}
        maxWidthClass="md:max-w-lg"
        testId="account-sheet"
      >
        <div className="space-y-3.5">
          <button
            type="button"
            onClick={() => setActiveSheet('edit_profile')}
            className="w-full h-11 px-4 rounded-full fl-nested hover:border-zinc-400 dark:hover:border-[#E5F73B]/60 flex items-center justify-between gap-2 text-xs font-bold text-zinc-900 dark:text-zinc-100 transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Pencil className="w-4 h-4 text-[#5F6E00] dark:text-[#E5F73B]" aria-hidden="true" />
              <span>Edit Profile, Goals &amp; Custom Brands</span>
            </span>
            <ChevronRight className="w-4 h-4 text-zinc-400" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveSheet(null);
              onOpenExportModal('pdf');
            }}
            className="w-full h-11 px-4 rounded-full bg-[#111114] dark:bg-[#1E1E26] hover:bg-zinc-800 dark:hover:bg-[#272732] text-white border border-zinc-800 dark:border-white/10 flex items-center justify-center gap-2 text-xs font-semibold transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#E5F73B]" aria-hidden="true" />
            <span>Export Work Report (CSV / Excel / PDF)</span>
          </button>

          {!confirmResetLogs ? (
            <button
              type="button"
              disabled={logs.length === 0}
              onClick={() => setConfirmResetLogs(true)}
              className="w-full h-10 px-4 rounded-full border border-red-500/25 bg-red-500/6 hover:bg-red-500/12 flex items-center justify-center gap-2 text-xs font-semibold text-red-600 dark:text-red-400 transition-colors disabled:opacity-40 cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset All Logs ({logs.length})</span>
            </button>
          ) : (
            <div className="p-4 rounded-2xl border border-red-500/35 bg-red-500/10 space-y-3 animate-panel-enter">
              <p className="text-xs font-semibold text-red-700 dark:text-red-300 leading-relaxed">
                Remove all {logs.length} logged {logs.length === 1 ? 'entry' : 'entries'}? Your creator profile, goals, rates, and custom platforms will be kept.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmResetLogs(false)}
                  className="flex-1 h-9 rounded-full fl-nested text-xs font-semibold text-zinc-700 dark:text-zinc-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={resettingLogs}
                  onClick={async () => {
                    if (resettingLogs) return;
                    setResettingLogs(true);
                    try {
                      await onResetAllLogs();
                      setConfirmResetLogs(false);
                      setActiveSheet(null);
                    } finally {
                      setResettingLogs(false);
                    }
                  }}
                  className="flex-1 h-9 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {resettingLogs ? 'Resetting...' : 'Confirm Reset'}
                </button>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-zinc-200/80 dark:border-white/[0.08] space-y-4">
            <button
              type="button"
              disabled={signingOut}
              onClick={async () => {
                setSigningOut(true);
                try {
                  setActiveSheet(null);
                  await onSignOut();
                } finally {
                  setSigningOut(false);
                }
              }}
              className="w-full h-11 px-4 rounded-full fl-nested hover:border-zinc-400 dark:hover:border-white/25 flex items-center justify-center gap-2 text-xs font-bold text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>{signingOut ? 'Signing Out...' : 'Sign Out'}</span>
            </button>

            <div className="pt-2 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
              <span className="font-mono font-semibold">FrameLog {APP_VERSION}</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#E5F73B]" aria-hidden="true" />
                <span>Built by Nihal Pawar</span>
              </span>
            </div>
          </div>
        </div>
      </BottomSheet>

      {/* Edit Profile, Goals & Custom Brands BottomSheet */}
      <BottomSheet
        isOpen={activeSheet === 'edit_profile'}
        onClose={() => setActiveSheet(null)}
        title="Edit Profile & Targets"
        subtitle="Display name, monthly goal, daily target & platforms"
        maxWidthClass="md:max-w-lg"
        testId="edit-profile-sheet"
      >
        <form onSubmit={handleSubmitProfile} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="edit-display-name"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
              >
                Display Name
              </label>
              <input
                id="edit-display-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={32}
                placeholder="Creator"
                className="w-full h-11 px-3.5 rounded-[18px] fl-nested text-[16px] sm:text-sm font-semibold text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
              />
            </div>

            <div>
              <label
                htmlFor="edit-role-title"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
              >
                Role Title
              </label>
              <input
                id="edit-role-title"
                type="text"
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                maxLength={48}
                placeholder="AI Video Episode Producer"
                className="w-full h-11 px-3.5 rounded-[18px] fl-nested text-[16px] sm:text-sm font-medium text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="edit-bio"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
            >
              Bio / Description
            </label>
            <textarea
              id="edit-bio"
              rows={2}
              value={bioDescription}
              onChange={(e) => setBioDescription(e.target.value)}
              placeholder="Describe your episodic AI studio workflow..."
              className="w-full p-3.5 rounded-[18px] fl-nested text-[16px] sm:text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B] resize-y"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="edit-goal-hours"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
              >
                Monthly Goal (Hours)
              </label>
              <div className="relative">
                <input
                  id="edit-goal-hours"
                  type="number"
                  min={1}
                  max={500}
                  step={0.5}
                  value={goalHours}
                  onChange={(e) => setGoalHours(e.target.value)}
                  className="w-full h-11 pl-3.5 pr-11 rounded-[18px] fl-nested font-mono text-[16px] sm:text-sm font-bold tabular-nums text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-zinc-500">
                  hrs
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="edit-daily-target"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
              >
                Daily Target (Min)
              </label>
              <div className="relative">
                <input
                  id="edit-daily-target"
                  type="number"
                  min={5}
                  max={720}
                  step={5}
                  value={dailyTargetMin}
                  onChange={(e) => setDailyTargetMin(e.target.value)}
                  className="w-full h-11 pl-3.5 pr-11 rounded-[18px] fl-nested font-mono text-[16px] sm:text-sm font-bold tabular-nums text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-zinc-500">
                  min
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <span className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Platforms / Brands
            </span>
            <div className="flex flex-wrap gap-1.5">
              {brands.map((b) => (
                <span
                  key={b}
                  className="inline-flex items-center gap-1.5 h-8 pl-3 pr-1.5 rounded-full fl-nested text-xs font-semibold text-zinc-800 dark:text-zinc-200"
                >
                  <span>{b}</span>
                  {brands.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveBrandLocal(b)}
                      aria-label={`Remove ${b} brand`}
                      className="w-5 h-5 rounded-full hover:bg-zinc-200 dark:hover:bg-white/10 flex items-center justify-center text-zinc-500 hover:text-red-500 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newBrand}
                onChange={(e) => setNewBrand(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddBrandLocal();
                  }
                }}
                placeholder="Add custom brand..."
                aria-label="Add custom brand"
                maxLength={24}
                className="flex-1 min-w-0 h-10 px-3.5 rounded-full fl-nested text-[16px] sm:text-xs font-medium text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
              />
              <button
                type="button"
                onClick={handleAddBrandLocal}
                className="h-10 px-4 rounded-full bg-[#111114] dark:bg-[#24242C] hover:bg-[#E5F73B] text-white hover:text-[#09090B] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add</span>
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="w-full h-12 rounded-full bg-[#E5F73B] hover:bg-[#D8EB2B] text-[#09090B] font-bold text-sm transition-colors cursor-pointer"
          >
            Save Profile &amp; Targets
          </button>
        </form>
      </BottomSheet>
    </div>
  );
};
