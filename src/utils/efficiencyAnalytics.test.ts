import test from 'node:test';
import assert from 'node:assert/strict';
import type { EpisodeEntry, WorkLog } from '../types/workLog';
import {
  calculateLogEfficiency,
  computeEfficiencyAnalytics,
  countWorkUnits,
  resolveEfficiencyStatus,
  sortEfficiencyItems,
} from './efficiencyAnalytics';

function makeEp(episodeNo: string, id = 'ep1'): EpisodeEntry {
  return {
    id,
    episodeNo,
    durationMin: 4,
    durationSec: 0,
    durationSeconds: 240,
  };
}

function makeLog(overrides: Partial<WorkLog>): WorkLog {
  const episodes = overrides.episodes ?? [makeEp('Ep 01')];
  return {
    id: overrides.id ?? 'log-1',
    date: overrides.date ?? '2026-12-01',
    brand: overrides.brand ?? 'KukuFM',
    show: overrides.show ?? 'Rahasya Nagar',
    episodes,
    totalDurationSeconds: episodes.reduce((s, e) => s + e.durationSeconds, 0),
    creations: overrides.creations ?? '',
    corrections: overrides.corrections ?? '',
    extraCorrections: overrides.extraCorrections ?? '',
    description: overrides.description ?? '',
    createdAt: overrides.createdAt ?? 1700000000000,
    updatedAt: overrides.updatedAt ?? 1700000000000,
  };
}

test('countWorkUnits handles numbers, numeric strings, delimited text lists, and blank/punctuation tokens', () => {
  assert.equal(countWorkUnits(3), 3);
  assert.equal(countWorkUnits(0), 0);
  assert.equal(countWorkUnits(-5), 0);
  assert.equal(countWorkUnits(2.6), 3);
  assert.equal(countWorkUnits('3'), 3);
  assert.equal(countWorkUnits(' 12 '), 12);
  assert.equal(countWorkUnits('0'), 0);

  assert.equal(countWorkUnits('Ep 1, Ep 2, Ep 3'), 3);
  assert.equal(countWorkUnits('Intro hook\nLip sync\nOutro pacing'), 3);
  assert.equal(countWorkUnits('Scene 1; Scene 2; ; - ; .'), 2);
  assert.equal(countWorkUnits('• Audio fix • Color grade'), 2);
  assert.equal(countWorkUnits('- Re-render\n- Subtitles'), 2);

  assert.equal(countWorkUnits(''), 0);
  assert.equal(countWorkUnits('   '), 0);
  assert.equal(countWorkUnits('.'), 0);
  assert.equal(countWorkUnits('-'), 0);
  assert.equal(countWorkUnits(null), 0);
  assert.equal(countWorkUnits(undefined), 0);
});

test('calculateLogEfficiency falls back to episode count when creations/corrections/extraCorrections are all empty', () => {
  const silentLog = makeLog({
    episodes: [makeEp('Ep 14', 'a'), makeEp('Ep 15', 'b')],
    creations: '',
    corrections: '',
    extraCorrections: '',
  });
  const res = calculateLogEfficiency(silentLog);
  assert.equal(res.creationsCount, 2);
  assert.equal(res.reworkCount, 0);
  assert.equal(res.firstPassPct, 100);
  assert.equal(res.reworkPct, 0);

  const mixedLog = makeLog({
    creations: 'Ep 14, Ep 15, Ep 16',
    corrections: 'Lip sync fix',
    extraCorrections: 'Client pacing redo',
  });
  const mixed = calculateLogEfficiency(mixedLog);
  assert.equal(mixed.creationsCount, 3);
  assert.equal(mixed.correctionsCount, 1);
  assert.equal(mixed.extraCorrectionsCount, 1);
  assert.equal(mixed.reworkCount, 2);
  assert.equal(mixed.totalUnits, 5);
  assert.equal(mixed.firstPassPct, 60);
  assert.equal(mixed.reworkPct, 40);
});

test('computeEfficiencyAnalytics aggregates Overall, By Brand, By Show, High Rework flags, and takeaways', () => {
  const logs: WorkLog[] = [
    makeLog({
      id: '1',
      brand: 'KukuFM',
      show: 'Rahasya Nagar',
      creations: '4',
      corrections: 'Audio sync, Lip fix',
      extraCorrections: 'Client intro redo',
    }),
    makeLog({
      id: '2',
      brand: 'Story TV',
      show: 'Mahabharat AI',
      creations: 'Ep 1, Ep 2, Ep 3, Ep 4, Ep 5',
      corrections: 'Color grade',
      extraCorrections: '',
    }),
    makeLog({
      id: '3',
      brand: 'Pocket FM',
      show: 'Silent Witness',
      episodes: [makeEp('Ep 01', 'a'), makeEp('Ep 02', 'b')],
      creations: '',
      corrections: '',
      extraCorrections: '',
    }),
  ];

  // Overall: creations = 4 + 5 + 2 = 11, corrections = 2 + 1 + 0 = 3, extra = 1 + 0 + 0 = 1
  // rework = 4, total = 15, firstPassPct = round(11/15*100) = 73, reworkPct = 27
  const summary = computeEfficiencyAnalytics(logs);
  assert.equal(summary.hasData, true);
  assert.equal(summary.overall.creationsCount, 11);
  assert.equal(summary.overall.correctionsCount, 3);
  assert.equal(summary.overall.extraCorrectionsCount, 1);
  assert.equal(summary.overall.reworkCount, 4);
  assert.equal(summary.overall.totalUnits, 15);
  assert.equal(summary.overall.firstPassPct, 73);
  assert.equal(summary.overall.reworkPct, 27);
  assert.equal(
    summary.overall.firstPassPct +
      summary.overall.correctionsPct +
      summary.overall.extraCorrectionsPct,
    100
  );
  assert.equal(summary.overall.statusLabel, 'Moderate Rework');

  // Default order is Most Rework: KukuFM · Rahasya Nagar has 3/7 = 43% rework (>30% -> High Rework)
  assert.equal(summary.byShow[0].label, 'KukuFM · Rahasya Nagar');
  assert.equal(summary.byShow[0].reworkPct, 43);
  assert.equal(summary.byShow[0].isHighRework, true);

  // Sorting by Most Efficient puts Pocket FM · Silent Witness (100%) first
  const mostEfficient = sortEfficiencyItems(summary.byShow, 'most_efficient');
  assert.equal(mostEfficient[0].label, 'Pocket FM · Silent Witness');
  assert.equal(mostEfficient[0].firstPassPct, 100);

  // Takeaway highlights #1 revision source: KukuFM · Rahasya Nagar = 3 / 4 = 75%
  assert.equal(
    summary.takeawayByShow,
    '"KukuFM · Rahasya Nagar" accounts for 75% of your revisions in this range.'
  );
  assert.equal(
    summary.takeawayByBrand,
    '"KukuFM" accounts for 75% of your revisions in this range.'
  );
});

test('zero-rework logs yield Clean Pipeline and positive 100% first-pass takeaway', () => {
  const cleanLogs = [
    makeLog({ id: 'a', creations: '3', corrections: '', extraCorrections: '' }),
    makeLog({ id: 'b', creations: '', corrections: '', extraCorrections: '', episodes: [makeEp('Ep 02')] }),
  ];
  const summary = computeEfficiencyAnalytics(cleanLogs);
  assert.equal(summary.overall.firstPassPct, 100);
  assert.equal(summary.overall.reworkPct, 0);
  assert.equal(summary.overall.statusLabel, 'Clean Pipeline');
  assert.equal(
    summary.takeaway,
    '100% first-pass delivery — zero revisions logged in this range.'
  );

  assert.equal(resolveEfficiencyStatus(85).statusLabel, 'Clean Pipeline');
  assert.equal(resolveEfficiencyStatus(84).statusLabel, 'Moderate Rework');
  assert.equal(resolveEfficiencyStatus(65).statusLabel, 'Moderate Rework');
  assert.equal(resolveEfficiencyStatus(64).statusLabel, 'High Rework');
});
