import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  Clock,
  FileSpreadsheet,
  Globe,
  LogOut,
  Moon,
  Play,
  Plus,
  Sparkles,
  Sun,
  Wind,
  X,
} from 'lucide-react';
import type {
  ExportFormat,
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
import { PWAInstallAction } from './NavigationShell';
import { useMotionPreference } from '../hooks/useMotionPreference';

interface ProfileSettingsDrawerProps {
  isOpen: boolean;
  settings: UserProfileSettings;
  userEmail?: string;
  userPhotoURL?: string;
  logs: WorkLog[];
  focusSection?: 'reminder' | null;
  onClose: () => void;
  onSaveSettings: (patch: Partial<UserProfileSettings>) => Promise<void>;
  onTogglePushNotifications: (enable: boolean) => Promise<{ ok: boolean; message?: string }>;
  onUpdateReminder: (patch: { reminderEnabled: boolean; reminderTime: string }) => Promise<void>;
  onUpdateFunNudges: (patch: { funNudgesEnabled: boolean; funNudgeCount: 4 | 5 }) => Promise<void>;
  onToggleTheme: () => Promise<void>;
  onOpenLandingPage: () => void;
  onReplayIntro: () => void;
  onOpenExportModal: (format: ExportFormat) => void;
  onResetAllLogs: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const ProfileSettingsDrawer: React.FC<ProfileSettingsDrawerProps> = ({
  isOpen,
  settings,
  userEmail,
  userPhotoURL,
  logs,
  focusSection,
  onClose,
  onSaveSettings,
  onTogglePushNotifications,
  onUpdateReminder,
  onUpdateFunNudges,
  onToggleTheme,
  onOpenLandingPage,
  onReplayIntro,
  onOpenExportModal,
  onResetAllLogs,
  onSignOut,
}) => {
  const {
    preference: motionPreference,
    osPrefersReduced,
    isReducedMotion,
    toggleReducedMotion,
    setPreference: setMotionPreference,
  } = useMotionPreference();

  const [displayName, setDisplayName] = useState(settings.displayName);
  const [roleTitle, setRoleTitle] = useState(settings.roleTitle);
  const [bioDescription, setBioDescription] = useState(settings.bioDescription);
  const [goalHours, setGoalHours] = useState(
    String(Math.round((settings.monthlyGoalMinutes / 60) * 10) / 10)
  );
  const [dailyTargetMin, setDailyTargetMin] = useState(String(settings.dailyTargetMinutes));
  const [brands, setBrands] = useState<string[]>(settings.customBrands);
  const [newBrand, setNewBrand] = useState('');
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
  const [confirmResetLogs, setConfirmResetLogs] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const reminderSectionRef = useRef<HTMLElement | null>(null);

  const effectivePhoto = userPhotoURL || settings.photoURL || '';
  const effectiveEmail = userEmail || settings.email || '';

  const initials = useMemo(() => {
    const parts = (displayName || settings.displayName || 'CR').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'CR';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }, [displayName, settings.displayName]);

  useEffect(() => {
    if (isOpen) {
      setDisplayName(settings.displayName);
      setRoleTitle(settings.roleTitle);
      setBioDescription(settings.bioDescription);
      setGoalHours(String(Math.round((settings.monthlyGoalMinutes / 60) * 10) / 10));
      setDailyTargetMin(String(settings.dailyTargetMinutes));
      setBrands(settings.customBrands);
      setNewBrand('');
      setPushEnabled(Boolean(settings.pushEnabled));
      setReminderEnabled(Boolean(settings.reminderEnabled));
      setReminderTime(normalizeReminderTime(settings.reminderTime || DEFAULT_REMINDER_TIME));
      setFunNudgesEnabled(Boolean(settings.funNudgesEnabled));
      setFunNudgeCount(settings.funNudgeCount === 5 ? 5 : 4);
      setNotifPermission(getNotificationPermissionState());
      setConfirmResetLogs(false);
      setSigningOut(false);
      setAvatarFailed(false);
    }
  }, [isOpen, settings]);

  useEffect(() => {
    if (isOpen && focusSection === 'reminder') {
      const timer = window.setTimeout(() => {
        reminderSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen, focusSection]);

  if (!isOpen) return null;

  const handleToggleMasterPush = async () => {
    if (pushBusy) return;
    setPushBusy(true);
    try {
      const next = !pushEnabled;
      const result = await onTogglePushNotifications(next);
      setNotifPermission(getNotificationPermissionState());
      if (result.ok) {
        setPushEnabled(next);
      } else {
        setPushEnabled(false);
      }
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
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-drawer-enter w-full max-w-lg h-full bg-white dark:bg-[#111115] border-l border-zinc-200 dark:border-white/10 shadow-2xl flex flex-col text-zinc-950 dark:text-white">
        {/* Sticky Drawer Header */}
        <div className="px-6 py-5 border-b border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-between shrink-0">
          <div>
            <h2 id="profile-drawer-title" className="text-xl font-extrabold tracking-tight">
              Creator Profile &amp; Settings
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Profile, targets, platforms, appearance &amp; work reports
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile settings"
            className="w-10 h-10 rounded-full fl-nested flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Authenticated Account Identity Banner */}
          <div className="rounded-[22px] fl-nested p-4 flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-full p-0.5 ring-2 ring-[#E5F73B] bg-[#111114] dark:bg-[#1D1D23] text-white font-bold text-sm flex items-center justify-center overflow-hidden shrink-0">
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
              <p className="text-sm font-bold text-zinc-950 dark:text-white truncate">
                {settings.displayName}
              </p>
              {effectiveEmail && (
                <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                  {effectiveEmail}
                </p>
              )}
            </div>
          </div>

          <form id="profile-settings-form" onSubmit={handleSubmitProfile} className="space-y-6">
            {/* 1. Creator Profile */}
            <section className="space-y-3.5">
              <h3 className="text-xs font-bold text-zinc-500 dark:text-zinc-400 tracking-wide">
                Creator Profile
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="settings-display-name"
                    className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    Display Name
                  </label>
                  <input
                    id="settings-display-name"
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
                    htmlFor="settings-role-title"
                    className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    Role Title
                  </label>
                  <input
                    id="settings-role-title"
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
                  htmlFor="settings-bio"
                  className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
                >
                  Bio / Description
                </label>
                <textarea
                  id="settings-bio"
                  rows={2}
                  value={bioDescription}
                  onChange={(e) => setBioDescription(e.target.value)}
                  placeholder="Describe your episodic AI studio workflow, tools, or client focus..."
                  className="w-full p-3.5 rounded-[18px] fl-nested text-[16px] sm:text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B] resize-y"
                />
              </div>
            </section>

            {/* 2. Targets */}
            <section className="space-y-3.5 pt-4 border-t border-zinc-200/80 dark:border-white/[0.08]">
              <h3 className="text-xs font-bold text-zinc-500 dark:text-zinc-400 tracking-wide">
                Targets
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="settings-goal-hours"
                    className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    Monthly Goal (Hours)
                  </label>
                  <div className="relative">
                    <input
                      id="settings-goal-hours"
                      type="number"
                      min={1}
                      max={500}
                      step={0.5}
                      value={goalHours}
                      onChange={(e) => setGoalHours(e.target.value)}
                      className="w-full h-11 pl-3.5 pr-12 rounded-[18px] fl-nested font-mono text-[16px] sm:text-sm font-bold tabular-nums text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-mono text-zinc-500">
                      hrs
                    </span>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="settings-daily-target"
                    className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    Daily Target (Minutes)
                  </label>
                  <div className="relative">
                    <input
                      id="settings-daily-target"
                      type="number"
                      min={5}
                      max={720}
                      step={5}
                      value={dailyTargetMin}
                      onChange={(e) => setDailyTargetMin(e.target.value)}
                      className="w-full h-11 pl-3.5 pr-12 rounded-[18px] fl-nested font-mono text-[16px] sm:text-sm font-bold tabular-nums text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-mono text-zinc-500">
                      min
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* 3. Platforms / Brands */}
            <section className="space-y-3 pt-4 border-t border-zinc-200/80 dark:border-white/[0.08]">
              <h3 className="text-xs font-bold text-zinc-500 dark:text-zinc-400 tracking-wide">
                Platforms / Brands
              </h3>

              <div className="flex flex-wrap gap-2">
                {brands.map((b) => (
                  <span
                    key={b}
                    className="inline-flex items-center gap-1.5 h-9 pl-3.5 pr-2 rounded-full fl-nested text-xs font-semibold text-zinc-800 dark:text-zinc-200"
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
                  placeholder="Add custom brand (e.g., JioCinema)..."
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
            </section>

            <button
              type="submit"
              className="w-full h-12 rounded-full bg-[#E5F73B] hover:bg-[#D8EB2B] text-[#09090B] font-bold text-sm transition-colors cursor-pointer shadow-xs"
            >
              Save Profile &amp; Targets
            </button>
          </form>

          {/* 3.5 Notifications */}
          <section
            id="daily-streak-reminder-section"
            ref={reminderSectionRef}
            className="pt-4 border-t border-zinc-200/80 dark:border-white/[0.08] space-y-3"
          >
            <h3 className="text-xs font-bold text-zinc-500 dark:text-zinc-400 tracking-wide">
              Notifications
            </h3>

            <div className="rounded-[24px] p-4 sm:p-5 bg-zinc-50 dark:bg-gradient-to-b dark:from-[#1B1B20] dark:to-[#131316] border border-zinc-200/90 dark:border-white/[0.08] space-y-4">
              {/* 1. Master Notifications Toggle */}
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
                      Notifications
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

              {/* Brief Notice ONLY if permission is explicitly blocked */}
              {notifPermission === 'denied' && (
                <p className="rounded-2xl px-3.5 py-2.5 bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-300">
                  Notifications are blocked in your device settings
                </p>
              )}

              {/* 2. Daily Streak Reminder */}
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
                    htmlFor="settings-reminder-time"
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
                      id="settings-reminder-time"
                      type="time"
                      value={reminderTime}
                      onChange={(e) => void handleReminderTimeChange(e.target.value)}
                      className="w-full h-11 pl-10 pr-3.5 rounded-[18px] fl-nested font-mono text-[16px] sm:text-sm font-bold text-zinc-950 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-[#E5F73B]"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Daily Creator Nudges */}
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
          </section>

          {/* 4. Appearance */}
          <section className="space-y-2.5 pt-4 border-t border-zinc-200/80 dark:border-white/[0.08]">
            <h3 className="text-xs font-bold text-zinc-500 dark:text-zinc-400 tracking-wide">
              Appearance
            </h3>

            <button
              type="button"
              onClick={() => void onToggleTheme()}
              className="w-full h-11 px-4 rounded-full fl-nested hover:border-zinc-400 dark:hover:border-white/20 flex items-center justify-center gap-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer"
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
                  onClose();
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
                  onClose();
                  onReplayIntro();
                }}
                className="h-11 px-4 rounded-full fl-nested hover:border-zinc-400 dark:hover:border-white/20 flex items-center justify-center gap-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 text-[#7A8700] dark:text-[#E5F73B]" aria-hidden="true" />
                <span>Replay Intro Animation</span>
              </button>
            </div>

            <PWAInstallAction />
          </section>

          {/* 5. Reports & Data */}
          <section className="space-y-3 pt-4 border-t border-zinc-200/80 dark:border-white/[0.08]">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-zinc-500 dark:text-zinc-400 tracking-wide">
                Reports &amp; Data
              </h3>
              <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                {logs.length} {logs.length === 1 ? 'entry' : 'entries'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenExportModal('pdf');
              }}
              className="w-full h-11 px-4 rounded-full bg-[#111114] dark:bg-[#1E1E26] hover:bg-zinc-800 dark:hover:bg-[#272732] text-white border border-zinc-800 dark:border-white/10 flex items-center justify-center gap-2 text-xs font-semibold transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#E5F73B]" aria-hidden="true" />
              <span>Export Work Report (CSV / Excel / PDF)</span>
            </button>

            {/* Subtle Danger Action: Reset All Logs */}
            {!confirmResetLogs ? (
              <button
                type="button"
                disabled={logs.length === 0}
                onClick={() => setConfirmResetLogs(true)}
                className="w-full h-10 px-4 rounded-full border border-red-500/25 bg-red-500/6 hover:bg-red-500/12 flex items-center justify-center gap-2 text-xs font-semibold text-red-600 dark:text-red-400 transition-colors disabled:opacity-40 cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset All Logs</span>
              </button>
            ) : (
              <div className="p-4 rounded-2xl border border-red-500/35 bg-red-500/10 space-y-3 animate-panel-enter">
                <p className="text-xs font-semibold text-red-700 dark:text-red-300 leading-relaxed">
                  Remove all {logs.length} logged {logs.length === 1 ? 'entry' : 'entries'}? Your creator profile, goals, and custom platforms will be kept.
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
                    onClick={async () => {
                      await onResetAllLogs();
                      setConfirmResetLogs(false);
                      onClose();
                    }}
                    className="flex-1 h-9 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Confirm Reset
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* 6. Account Session */}
          <section className="pt-4 pb-2 border-t border-zinc-200/80 dark:border-white/[0.08]">
            <button
              type="button"
              disabled={signingOut}
              onClick={async () => {
                setSigningOut(true);
                try {
                  onClose();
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

            <div className="mt-5 pt-4 border-t border-zinc-200/70 dark:border-white/[0.06] flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
              <span className="font-mono font-semibold">FrameLog {APP_VERSION}</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#E5F73B]" aria-hidden="true" />
                <span>Built by Nihal Pawar</span>
              </span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
