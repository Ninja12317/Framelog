import test from 'node:test';
import assert from 'node:assert/strict';
import type { EpisodeEntry, WorkLog } from '../types/workLog';
import {
  findCloneSetupSource,
  getIstDateIso,
  getRecentShowQuickFills,
  incrementEpisodeLabel,
} from './episodeUtils';

function makeEp(episodeNo: string, min = 4, sec = 0, id = 'ep-1'): EpisodeEntry {
  return {
    id,
    episodeNo,
    durationMin: min,
    durationSec: sec,
    durationSeconds: min * 60 + sec,
  };
}

function makeLog(overrides: Partial<WorkLog>): WorkLog {
  const episodes = overrides.episodes ?? [makeEp('Ep 14', 4, 30)];
  return {
    id: overrides.id ?? 'log-1',
    date: overrides.date ?? '2026-11-30',
    brand: overrides.brand ?? 'KukuFM',
    show: overrides.show ?? 'Rahasya Nagar',
    episodes,
    totalDurationSeconds: episodes.reduce((sum, ep) => sum + ep.durationSeconds, 0),
    creations: overrides.creations ?? '',
    corrections: overrides.corrections ?? '',
    extraCorrections: overrides.extraCorrections ?? '',
    description: overrides.description ?? '',
    createdAt: overrides.createdAt ?? 1700000000000,
    updatedAt: overrides.updatedAt ?? 1700000000000,
  };
}

test('incrementEpisodeLabel increments last numeric segment while preserving prefix, separators, and zero-padding', () => {
  assert.equal(incrementEpisodeLabel('Ep 14'), 'Ep 15');
  assert.equal(incrementEpisodeLabel('Episode 09'), 'Episode 10');
  assert.equal(incrementEpisodeLabel('Episode 008'), 'Episode 009');
  assert.equal(incrementEpisodeLabel('EP-7'), 'EP-8');
  assert.equal(incrementEpisodeLabel('#12'), '#13');
  assert.equal(incrementEpisodeLabel('14'), '15');
  assert.equal(incrementEpisodeLabel('09'), '10');
  assert.equal(incrementEpisodeLabel('S2 Ep 09'), 'S2 Ep 10');
  assert.equal(incrementEpisodeLabel('Ep 14 (Final)'), 'Ep 15 (Final)');
  assert.equal(incrementEpisodeLabel('Pilot'), '');
  assert.equal(incrementEpisodeLabel('   '), '');
});

test('getRecentShowQuickFills returns up to 5 unique pairs ordered by recency then frequency', () => {
  const logs: WorkLog[] = [
    makeLog({
      id: '1',
      date: '2026-12-01',
      createdAt: 500,
      updatedAt: 500,
      brand: 'KukuFM',
      show: 'Rahasya Nagar',
      episodes: [makeEp('Ep 13', 4, 0, 'a'), makeEp('Ep 14', 5, 10, 'b')],
    }),
    makeLog({
      id: '2',
      date: '2026-11-30',
      createdAt: 400,
      updatedAt: 400,
      brand: 'Story TV',
      show: 'Mahabharat AI',
      episodes: [makeEp('Episode 09')],
    }),
    // Tie on date + timestamp with id '2', but higher usageCount -> should rank ahead
    makeLog({
      id: '3',
      date: '2026-11-30',
      createdAt: 400,
      updatedAt: 400,
      brand: 'Pocket FM',
      show: 'Shadow Blade',
      episodes: [makeEp('EP-7')],
    }),
    makeLog({
      id: '3b',
      date: '2026-11-28',
      createdAt: 200,
      updatedAt: 200,
      brand: 'pocket fm',
      show: 'shadow blade',
      episodes: [makeEp('EP-6')],
    }),
    makeLog({
      id: '4',
      date: '2026-11-27',
      createdAt: 150,
      updatedAt: 150,
      brand: 'YouTube',
      show: 'Mythic Shorts',
      episodes: [makeEp('#12')],
    }),
    makeLog({
      id: '5',
      date: '2026-11-26',
      createdAt: 120,
      updatedAt: 120,
      brand: 'Freelance',
      show: 'Sci-Fi Pilot',
      episodes: [makeEp('Pilot')],
    }),
    makeLog({
      id: '6',
      date: '2026-11-20',
      createdAt: 100,
      updatedAt: 100,
      brand: 'KukuFM',
      show: 'Old Show',
      episodes: [makeEp('Ep 01')],
    }),
  ];

  const chips = getRecentShowQuickFills(logs, 5);
  assert.equal(chips.length, 5);
  assert.equal(chips[0].show, 'Rahasya Nagar');
  assert.equal(chips[0].nextEp, 'Ep 15');

  // Shadow Blade had usageCount 2 vs Mahabharat AI usageCount 1 on same date+timestamp
  assert.equal(chips[1].show, 'Shadow Blade');
  assert.equal(chips[1].nextEp, 'EP-8');
  assert.equal(chips[1].usageCount, 2);

  assert.equal(chips[2].show, 'Mahabharat AI');
  assert.equal(chips[2].nextEp, 'Episode 10');

  assert.equal(chips[3].show, 'Mythic Shorts');
  assert.equal(chips[3].nextEp, '#13');

  assert.equal(chips[4].show, 'Sci-Fi Pilot');
  assert.equal(chips[4].nextEp, '');
});

test('findCloneSetupSource prioritizes yesterday IST log and falls back to most recent log', () => {
  const logs: WorkLog[] = [
    makeLog({
      id: 'today-log',
      date: '2026-12-01',
      createdAt: 900,
      updatedAt: 900,
      brand: 'YouTube',
      show: 'Today Show',
      episodes: [makeEp('Ep 02')],
    }),
    makeLog({
      id: 'yest-log',
      date: '2026-11-30',
      createdAt: 600,
      updatedAt: 600,
      brand: 'KukuFM',
      show: 'Rahasya Nagar',
      episodes: [makeEp('Ep 14')],
    }),
  ];

  const yestResult = findCloneSetupSource(logs, '2026-11-30');
  assert.ok(yestResult);
  assert.equal(yestResult.isYesterday, true);
  assert.equal(yestResult.sourceLog.id, 'yest-log');
  assert.equal(yestResult.nextEp, 'Ep 15');

  const fallbackResult = findCloneSetupSource(logs, '2026-12-05');
  assert.ok(fallbackResult);
  assert.equal(fallbackResult.isYesterday, false);
  assert.equal(fallbackResult.sourceLog.id, 'today-log');
  assert.equal(fallbackResult.nextEp, 'Ep 03');

  assert.equal(findCloneSetupSource([], '2026-11-30'), null);
});

test('getIstDateIso returns valid YYYY-MM-DD in Asia/Kolkata timezone', () => {
  // 2026-12-01T19:00:00Z is 2026-12-02 00:30 IST (+05:30)
  const utcEvening = new Date('2026-12-01T19:00:00Z');
  assert.equal(getIstDateIso(utcEvening), '2026-12-02');
});
