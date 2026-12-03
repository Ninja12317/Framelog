import test from 'node:test';
import assert from 'node:assert/strict';
import type { WorkLog } from '../types/workLog';
import {
  calculateAchievements,
  formatMilestoneMinutesClock,
  getIsoWeekStartIso,
} from './achievements';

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

test('formatMilestoneMinutesClock formats minutes above 60 and handles NaN/negatives safely', () => {
  assert.equal(formatMilestoneMinutesClock(2535), '42:15');
  assert.equal(formatMilestoneMinutesClock(3600), '60:00');
  assert.equal(formatMilestoneMinutesClock(7200), '120:00');
  assert.equal(formatMilestoneMinutesClock(-50), '00:00');
  assert.equal(formatMilestoneMinutesClock(Number.NaN), '00:00');
});

test('getIsoWeekStartIso strictly anchors Monday-to-Sunday ISO weeks', () => {
  // 2026-12-02 is Wednesday -> Monday 2026-11-30
  assert.equal(getIsoWeekStartIso('2026-12-02'), '2026-11-30');
  // 2026-11-30 is Monday -> Monday 2026-11-30
  assert.equal(getIsoWeekStartIso('2026-11-30'), '2026-11-30');
  // 2026-12-06 is Sunday -> still Monday 2026-11-30
  assert.equal(getIsoWeekStartIso('2026-12-06'), '2026-11-30');
  // 2026-11-29 is Sunday -> previous ISO week Monday 2026-11-23
  assert.equal(getIsoWeekStartIso('2026-11-29'), '2026-11-23');
});

test('empty logs return 0 of 12 unlocked and rookie tier', () => {
  const res = calculateAchievements([], '2026-12-02');
  assert.equal(res.unlockedCount, 0);
  assert.equal(res.totalCount, 12);
  assert.equal(res.creatorTier, 'Rookie Cutter');
  assert.equal(res.nextMilestone.allUnlocked, false);
  assert.equal(res.nextMilestone.badge?.id, 'daily-warmup');
});

test('daily, ISO weekly, monthly, and all-time badges evaluate active cycle and count timesEarned', () => {
  // 7 consecutive days: 2026-11-26 through 2026-12-02 (all clean, 0 corrections)
  // Current ISO week (Mon 2026-11-30 -> Sun 2026-12-06):
  //   Nov 30: 2 eps (900s), Dec 01: 1 ep (900s), Dec 02: 2 eps (1920s) => 5 clean eps, 3720s (62m)
  // Today (2026-12-02): 1920s (32m) => unlocks Daily Warmup, Daily Sprinter, Studio Marathon
  const logs: WorkLog[] = [
    makeLog({ id: 'd1', date: '2026-11-26', totalDurationSeconds: 600 }),
    makeLog({ id: 'd2', date: '2026-11-27', totalDurationSeconds: 600 }),
    makeLog({ id: 'd3', date: '2026-11-28', totalDurationSeconds: 600 }),
    makeLog({ id: 'd4', date: '2026-11-29', totalDurationSeconds: 900 }),
    makeLog({
      id: 'd5',
      date: '2026-11-30',
      totalDurationSeconds: 900,
      episodes: [
        { id: 'e5a', episodeNo: 'Ep 5', durationMin: 7, durationSec: 30, durationSeconds: 450 },
        { id: 'e5b', episodeNo: 'Ep 6', durationMin: 7, durationSec: 30, durationSeconds: 450 },
      ],
    }),
    makeLog({ id: 'd6', date: '2026-12-01', totalDurationSeconds: 900 }),
    makeLog({
      id: 'd7',
      date: '2026-12-02',
      totalDurationSeconds: 1920,
      episodes: [
        { id: 'e7a', episodeNo: 'Ep 8', durationMin: 16, durationSec: 0, durationSeconds: 960 },
        { id: 'e7b', episodeNo: 'Ep 9', durationMin: 16, durationSec: 0, durationSeconds: 960 },
      ],
    }),
  ];

  const res = calculateAchievements(logs, '2026-12-02');
  const byId = new Map(res.badges.map((b) => [b.id, b]));

  // Active day (Dec 2 = 32 mins)
  assert.equal(byId.get('daily-warmup')?.unlocked, true);
  assert.equal(byId.get('daily-warmup')?.timesEarned, 7); // all 7 days >= 5 mins
  assert.equal(byId.get('daily-sprinter')?.unlocked, true);
  assert.equal(byId.get('daily-sprinter')?.timesEarned, 4); // Nov 29, 30, Dec 1, Dec 2 >= 15 mins
  assert.equal(byId.get('studio-marathon')?.unlocked, true);
  assert.equal(byId.get('studio-marathon')?.timesEarned, 1);

  // Active ISO week (Mon Nov 30 - Wed Dec 2 = 3720s = 62 mins, 5 clean eps)
  assert.equal(byId.get('weekly-rhythm')?.unlocked, true);
  assert.equal(byId.get('weekly-rhythm')?.timesEarned, 2); // prev ISO week had 2700s (45m) + this ISO week 62m
  assert.equal(byId.get('weekly-60m-club')?.unlocked, true);
  assert.equal(byId.get('weekly-powerhouse')?.unlocked, false);
  assert.equal(byId.get('zero-rework-week')?.unlocked, true);
  assert.equal(byId.get('zero-rework-week')?.timesEarned, 1);

  // Permanent All-Time
  assert.equal(byId.get('first-hour-shipped')?.unlocked, true);
  assert.equal(byId.get('seven-day-iron-streak')?.unlocked, true);
});

test('strict IST recurring resets clear daily, ISO weekly, and monthly unlocks on new cycle while preserving timesEarned and permanent All-Time badges', () => {
  const logs: WorkLog[] = [
    // Last month & last week: 2026-11-23..29 (7-day streak + 125 mins total in Nov)
    makeLog({ id: 'n1', date: '2026-11-23', totalDurationSeconds: 1800 }),
    makeLog({ id: 'n2', date: '2026-11-24', totalDurationSeconds: 1800 }),
    makeLog({ id: 'n3', date: '2026-11-25', totalDurationSeconds: 1800 }),
    makeLog({ id: 'n4', date: '2026-11-26', totalDurationSeconds: 1800 }),
    makeLog({ id: 'n5', date: '2026-11-27', totalDurationSeconds: 600 }),
    makeLog({ id: 'n6', date: '2026-11-28', totalDurationSeconds: 600 }),
    makeLog({ id: 'n7', date: '2026-11-29', totalDurationSeconds: 600 }),
  ];

  // Evaluate on Tuesday 2026-12-01 (new day, new ISO week starting Mon Nov 30, new month Dec)
  const res = calculateAchievements(logs, '2026-12-01');
  const byId = new Map(res.badges.map((b) => [b.id, b]));

  // Daily badges reset to locked with 0 progress, but timesEarned remembered!
  assert.equal(byId.get('daily-warmup')?.unlocked, false);
  assert.equal(byId.get('daily-warmup')?.currentValue, 0);
  assert.equal(byId.get('daily-warmup')?.timesEarned, 7);

  // Weekly badges (including Zero-Rework Week) reset on Monday 12 AM IST, timesEarned remembered!
  assert.equal(byId.get('weekly-60m-club')?.unlocked, false);
  assert.equal(byId.get('weekly-60m-club')?.timesEarned, 1);
  assert.equal(byId.get('zero-rework-week')?.unlocked, false);
  assert.equal(byId.get('zero-rework-week')?.timesEarned, 1);

  // Monthly badges reset on 1st of month, timesEarned remembered!
  assert.equal(byId.get('monthly-builder')?.unlocked, false);
  assert.equal(byId.get('monthly-builder')?.timesEarned, 1);

  // All-Time badges remain permanently unlocked!
  assert.equal(byId.get('first-hour-shipped')?.unlocked, true);
  assert.equal(byId.get('seven-day-iron-streak')?.unlocked, true);
});

test('Zero-Rework Week stays locked if current ISO week has corrections', () => {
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
  assert.equal(zeroRework?.timesEarned, 0);
});
