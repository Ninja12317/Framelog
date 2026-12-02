import test from 'node:test';
import assert from 'node:assert/strict';
import type { WorkLog } from '../types/workLog';
import { calculateAchievements, formatMilestoneMinutesClock } from './achievements';

function makeLog(overrides: Partial<WorkLog> = {}): WorkLog {
  const durationSec = overrides.totalDurationSeconds ?? 300;
  return {
    id: overrides.id ?? 'log-1',
    date: overrides.date ?? '2026-12-02',
    brand: overrides.brand ?? 'KukuFM',
    show: overrides.show ?? 'Rahasya Nagar',
    episodes: overrides.episodes ?? [
      {
        id: 'ep-1',
        episodeNo: 'Ep 01',
        durationMin: Math.floor(durationSec / 60),
        durationSec: durationSec % 60,
        durationSeconds: durationSec,
      },
    ],
    totalDurationSeconds: durationSec,
    creations: overrides.creations ?? '',
    corrections: overrides.corrections ?? '',
    extraCorrections: overrides.extraCorrections ?? '',
    description: overrides.description ?? '',
    createdAt: overrides.createdAt ?? 1_700_000_000_000,
    updatedAt: overrides.updatedAt ?? 1_700_000_000_000,
  };
}

test('formatMilestoneMinutesClock formats minutes above 60 cleanly', () => {
  assert.equal(formatMilestoneMinutesClock(2535), '42:15');
  assert.equal(formatMilestoneMinutesClock(3600), '60:00');
  assert.equal(formatMilestoneMinutesClock(7200), '120:00');
});

test('empty logs return 0 of 12 unlocked and rookie tier', () => {
  const res = calculateAchievements([], '2026-12-02');
  assert.equal(res.unlockedCount, 0);
  assert.equal(res.totalCount, 12);
  assert.equal(res.creatorTier, 'Rookie Cutter');
  assert.equal(res.nextMilestone.allUnlocked, false);
  assert.equal(res.nextMilestone.badge?.id, 'daily-warmup');
});

test('daily, weekly, monthly, and all-time badges unlock at exact thresholds', () => {
  // 7 consecutive days: 2026-11-26 through 2026-12-02 (all clean, 0 corrections)
  // Day 2026-12-02 has 32 mins (unlocks Daily Warmup, Daily Sprinter, Studio Marathon)
  // Week of 2026-11-29 (Sun) -> 2026-12-05 (Sat) has 5+ clean episodes totaling 65+ mins
  const logs: WorkLog[] = [
    makeLog({ id: 'd1', date: '2026-11-26', totalDurationSeconds: 600 }),
    makeLog({ id: 'd2', date: '2026-11-27', totalDurationSeconds: 600 }),
    makeLog({ id: 'd3', date: '2026-11-28', totalDurationSeconds: 600 }),
    makeLog({
      id: 'd4',
      date: '2026-11-29',
      totalDurationSeconds: 900,
      episodes: [
        { id: 'e4a', episodeNo: 'Ep 4', durationMin: 7, durationSec: 30, durationSeconds: 450 },
        { id: 'e4b', episodeNo: 'Ep 5', durationMin: 7, durationSec: 30, durationSeconds: 450 },
      ],
    }),
    makeLog({ id: 'd5', date: '2026-11-30', totalDurationSeconds: 900 }),
    makeLog({ id: 'd6', date: '2026-12-01', totalDurationSeconds: 900 }),
    makeLog({
      id: 'd7',
      date: '2026-12-02',
      totalDurationSeconds: 1920, // 32 mins
      episodes: [
        { id: 'e7a', episodeNo: 'Ep 8', durationMin: 16, durationSec: 0, durationSeconds: 960 },
        { id: 'e7b', episodeNo: 'Ep 9', durationMin: 16, durationSec: 0, durationSeconds: 960 },
      ],
    }),
  ];

  const res = calculateAchievements(logs, '2026-12-02');
  const byId = new Map(res.badges.map((b) => [b.id, b]));

  // Daily
  assert.equal(byId.get('daily-warmup')?.unlocked, true);
  assert.equal(byId.get('daily-sprinter')?.unlocked, true);
  assert.equal(byId.get('studio-marathon')?.unlocked, true);

  // Weekly (Sun Nov 29 - Wed Dec 2 = 900 + 900 + 900 + 1920 = 4620s = 77 mins)
  assert.equal(byId.get('weekly-rhythm')?.unlocked, true);
  assert.equal(byId.get('weekly-60m-club')?.unlocked, true);
  assert.equal(byId.get('weekly-powerhouse')?.unlocked, false);

  // All-Time
  assert.equal(byId.get('first-hour-shipped')?.unlocked, true);
  assert.equal(byId.get('seven-day-iron-streak')?.unlocked, true);
  assert.equal(byId.get('zero-rework-week')?.unlocked, true);

  assert.equal(res.recentUnlocked.length, 4);
  assert.equal(res.grouped.daily.length, 3);
  assert.equal(res.grouped.weekly.length, 3);
  assert.equal(res.grouped.monthly.length, 3);
  assert.equal(res.grouped.all_time.length, 3);
});

test('Zero-Rework Week stays locked if a week has corrections', () => {
  const logs: WorkLog[] = [
    makeLog({
      id: 'w1',
      date: '2026-12-01',
      totalDurationSeconds: 600,
      corrections: 'Audio lip-sync fix',
      episodes: [
        { id: 'e1', episodeNo: 'Ep 1', durationMin: 2, durationSec: 0, durationSeconds: 120 },
        { id: 'e2', episodeNo: 'Ep 2', durationMin: 2, durationSec: 0, durationSeconds: 120 },
        { id: 'e3', episodeNo: 'Ep 3', durationMin: 2, durationSec: 0, durationSeconds: 120 },
        { id: 'e4', episodeNo: 'Ep 4', durationMin: 2, durationSec: 0, durationSeconds: 120 },
        { id: 'e5', episodeNo: 'Ep 5', durationMin: 2, durationSec: 0, durationSeconds: 120 },
      ],
    }),
  ];

  const res = calculateAchievements(logs, '2026-12-02');
  const zeroRework = res.badges.find((b) => b.id === 'zero-rework-week');
  assert.equal(zeroRework?.unlocked, false);
});
