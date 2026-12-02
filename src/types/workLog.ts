export type ThemeMode = 'dark' | 'light';

export type NavTab = 'dashboard' | 'log' | 'history' | 'insights' | 'teams';

export type HistoryTimePreset = 'all' | 'this_month' | 'last_month' | 'this_week' | 'custom';

export type InsightsPeriod = 'this_month' | 'last_30_days' | 'this_week' | 'all';

export type ExportFormat = 'csv' | 'xlsx' | 'pdf';

export type ExportTimeScope = 'all' | 'specific_month' | 'this_week' | 'custom_range';

export interface ExportFilterConfig {
  format: ExportFormat;
  timeScope: ExportTimeScope;
  specificMonthYear: string; // YYYY-MM
  customStart: string; // YYYY-MM-DD
  customEnd: string; // YYYY-MM-DD
  useDurationFilter: boolean;
  minDurationMin: string;
  maxDurationMin: string;
  brand: string; // 'All' or exact brand
}

export interface EpisodeEntry {
  id: string;
  episodeNo: string;
  durationMin: number;
  durationSec: number;
  durationSeconds: number;
}

export interface WorkLog {
  id: string;
  date: string; // ISO YYYY-MM-DD
  brand: string;
  show: string;
  episodes: EpisodeEntry[];
  totalDurationSeconds: number;
  creations: string;
  corrections: string;
  extraCorrections: string;
  description: string;
  createdAt: number;
  updatedAt: number;
}

export interface EpisodeDraft {
  id: string;
  episodeNo: string;
  durationMin: number;
  durationSec: number;
}

export interface WorkLogDraft {
  date: string;
  brand: string;
  show: string;
  episodes: EpisodeDraft[];
  creations: string;
  corrections: string;
  extraCorrections: string;
  description: string;
}

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

export type PricingMode = 'per_minute' | 'per_second' | 'per_episode';

export interface BillingRateConfig {
  currency: CurrencyCode;
  pricingMode: PricingMode;
  baseRate: number;
  brandOverrides: Record<string, number>;
  upiOrPaymentNote?: string;
}

export interface UserProfileSettings {
  displayName: string;
  email: string;
  photoURL: string;
  roleTitle: string;
  bioDescription: string;
  monthlyGoalMinutes: number;
  dailyTargetMinutes: number;
  customBrands: string[];
  theme: ThemeMode;
  teamsWaitlist?: boolean;
  pushEnabled: boolean;
  reminderEnabled: boolean;
  reminderTime: string; // "HH:MM" 24h local format, default "18:00"
  funNudgesEnabled: boolean;
  funNudgeCount: 4 | 5;
  billingRateConfig?: BillingRateConfig;
  updatedAt?: number;
}

export interface MonthlySummary {
  totalSeconds: number;
  logCount: number;
  episodeCount: number;
  activeDaysCount: number;
  avgDailySeconds: number;
  goalPercent: number;
  goalHours: number;
  completedHours: number;
}

export interface DaySummary {
  totalSeconds: number;
  logCount: number;
  episodeCount: number;
}

export interface FilteredSummary {
  totalSeconds: number;
  episodeCount: number;
  logCount: number;
  activeDays: number;
}

export interface CalendarDay {
  iso: string;
  dayShort: string;
  dayNum: number;
  isToday: boolean;
  hasLogs: boolean;
  logCount: number;
  episodeCount: number;
  totalSeconds: number;
}

export interface PaceMetrics {
  currentSeconds: number;
  goalSeconds: number;
  remainingSeconds: number;
  daysLeftInMonth: number;
  dailyPaceNeededSeconds: number;
  goalPercent: number;
  isGoalMet: boolean;
}

export interface HeatmapDay {
  iso: string;
  totalSeconds: number;
  episodeCount: number;
  level: 0 | 1 | 2 | 3 | 4;
  isFuture: boolean;
}

export interface DailyBarPoint {
  date: string;
  label: string;
  minutes: number;
  totalSeconds: number;
  episodeCount: number;
}

export interface ShowLeaderboardItem {
  show: string;
  brand: string;
  totalSeconds: number;
  episodeCount: number;
  logCount: number;
  sharePercent: number;
}

export interface WorkLogValidationErrors {
  date?: string;
  brand?: string;
  show?: string;
  episodes?: string;
}

export const DEFAULT_BRANDS: string[] = [
  'KukuFM',
  'Story TV',
  'Pocket FM',
  'YouTube',
  'Freelance',
];

export const DEFAULT_SETTINGS: UserProfileSettings = {
  displayName: 'Creator',
  email: '',
  photoURL: '',
  roleTitle: 'AI Video Episode Producer',
  bioDescription: '',
  monthlyGoalMinutes: 1800, // 30 hours
  dailyTargetMinutes: 60, // 1 hour
  customBrands: [...DEFAULT_BRANDS],
  theme: 'dark',
  teamsWaitlist: false,
  pushEnabled: false,
  reminderEnabled: false,
  reminderTime: '18:00',
  funNudgesEnabled: true,
  funNudgeCount: 4,
};
