import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS,
  type BillingRateConfig,
  type WorkLog,
} from '../types/workLog';
import { buildAssistantContextSnapshot } from './assistantContext';

function makeLog(idx: number, overrides: Partial<WorkLog> = {}): WorkLog {
  const day = String(((idx - 1) % 28) + 1).padStart(2, '0');
  return {
    id: `log-${idx}`,
    date: overrides.date ?? `2026-12-${day}`,
    brand: overrides.brand ?? (idx % 2 === 0 ? 'KukuFM' : 'Story TV'),
    show: overrides.show ?? `Show ${idx}`,
    episodes: overrides.episodes ?? [
      {
        id: `ep-${idx}`,
        episodeNo: `Ep ${idx}`,
        durationMin: 3,
        durationSec: 0,
        durationSeconds: 180,
      },
    ],
    totalDurationSeconds: overrides.totalDurationSeconds ?? 180,
    creations: overrides.creations ?? '2',
    corrections: overrides.corrections ?? (idx % 2 === 0 ? '1' : ''),
    extraCorrections: overrides.extraCorrections ?? '',
    description: overrides.description ?? 'Clean pass',
    createdAt: 1_700_000_000_000 + idx * 1000,
    updatedAt: 1_700_000_000_000 + idx * 1000,
  };
}

test('buildAssistantContextSnapshot aggregates profile, wallet, badges, efficiency, and logs accurately', () => {
  const logs = [
    makeLog(1, { date: '2026-12-07', brand: 'KukuFM', show: 'Rahasya Nagar', totalDurationSeconds: 300 }),
    makeLog(2, { date: '2026-12-06', brand: 'Story TV', show: 'Mahabharat AI', totalDurationSeconds: 240 }),
  ];

  const rateConfig: BillingRateConfig = {
    currency: 'INR',
    pricingMode: 'per_minute',
    baseRate: 200,
    brandOverrides: { KukuFM: 300 },
  };

  const snapshot = buildAssistantContextSnapshot({
    logs,
    settings: { ...DEFAULT_SETTINGS, displayName: 'Nihal' },
    rateConfig,
    dailyStreak: 2,
    userEmail: 'nihal@example.com',
    todayIso: '2026-12-07',
  });

  assert.equal(snapshot.profile.displayName, 'Nihal');
  assert.equal(snapshot.profile.todayIstIso, '2026-12-07');
  assert.equal(snapshot.profile.todayMinutes, 5);
  assert.equal(snapshot.profile.thisMonthMinutes, 9);
  assert.equal(snapshot.profile.dailyStreak, 2);

  assert.equal(snapshot.wallet.rateConfigured, true);
  assert.equal(snapshot.wallet.todayEarnings, '₹1,500');
  assert.equal(snapshot.wallet.thisMonthEarnings, '₹2,300');

  assert.equal(snapshot.analytics.totalLogsCount, 2);
  assert.equal(snapshot.recentLogs.length, 2);
  assert.equal(snapshot.recentLogs[0].d, '2026-12-07');
  assert.equal(snapshot.recentLogs[0].b, 'KukuFM');
  assert.ok(snapshot.appGuide.fastInput.includes('Fast Input'));
});

test('buildAssistantContextSnapshot caps recentLogs at 150 newest entries and handles unconfigured rates', () => {
  const manyLogs = Array.from({ length: 165 }, (_, i) => makeLog(i + 1));
  const emptyRate: BillingRateConfig = {
    currency: 'INR',
    pricingMode: 'per_minute',
    baseRate: 0,
    brandOverrides: {},
  };

  const snapshot = buildAssistantContextSnapshot({
    logs: manyLogs,
    settings: DEFAULT_SETTINGS,
    rateConfig: emptyRate,
    dailyStreak: 0,
    todayIso: '2026-12-07',
  });

  assert.equal(snapshot.analytics.totalLogsCount, 165);
  assert.equal(snapshot.analytics.includedLogsCount, 150);
  assert.equal(snapshot.recentLogs.length, 150);
  assert.equal(snapshot.wallet.rateConfigured, false);
  assert.equal(snapshot.wallet.thisMonthEarnings, null);
});

test('buildAssistantContextSnapshot handles null or undefined inputs safely without throwing', () => {
  const snapshot = buildAssistantContextSnapshot({
    logs: null,
    settings: null,
    rateConfig: null,
    dailyStreak: Number.NaN,
    todayIso: 'invalid-date',
  });

  assert.equal(snapshot.profile.displayName, 'Creator');
  assert.equal(snapshot.profile.dailyStreak, 0);
  assert.equal(snapshot.analytics.totalLogsCount, 0);
  assert.equal(snapshot.recentLogs.length, 0);
  assert.equal(snapshot.wallet.rateConfigured, false);
});
