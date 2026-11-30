import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildActivityHeatmap,
  buildDailyOutputSeries,
  buildExportFilename,
  calculateDailyStreak,
  calculateDaySummary,
  calculateFilteredSummary,
  calculateLongestStreak,
  calculateMonthlyPace,
  calculateMonthlySummary,
  clampSeconds,
  computeDurationSeconds,
  describeExportScope,
  filterDashboardLogs,
  filterHistoryLogs,
  filterLogsByInsightsPeriod,
  filterLogsForExport,
  formatDurationClock,
  formatEpisodesBreakdown,
  formatFullDuration,
  formatHeroDuration,
  getTopShowsBreakdown,
  groupLogsByDate,
  suggestNextEpisodeNo,
  sumEpisodesDuration,
  validateWorkLogDraft,
} from './metrics';
import type { EpisodeEntry, ExportFilterConfig, WorkLog } from '../types/workLog';

function makeEp(episodeNo: string, min: number, sec: number, id = 'ep1'): EpisodeEntry {
  return {
    id,
    episodeNo,
    durationMin: min,
    durationSec: sec,
    durationSeconds: min * 60 + sec,
  };
}

function makeLog(overrides: Partial<WorkLog>): WorkLog {
  const episodes = overrides.episodes ?? [makeEp('Ep 14', 4, 35)];
  const total =
    overrides.totalDurationSeconds ??
    episodes.reduce((s, e) => s + e.durationSeconds, 0);
  return {
    id: overrides.id ?? 'log-1',
    date: overrides.date ?? '2026-11-30',
    brand: overrides.brand ?? 'KukuFM',
    show: overrides.show ?? 'Rahasya Nagar',
    episodes,
    totalDurationSeconds: total,
    creations: overrides.creations ?? 'Generated 3 noir alley shots',
    corrections: overrides.corrections ?? '',
    extraCorrections: overrides.extraCorrections ?? '',
    description: overrides.description ?? 'Final cut exported.',
    createdAt: overrides.createdAt ?? 1700000000000,
    updatedAt: overrides.updatedAt ?? 1700000000000,
  };
}

test('suggestNextEpisodeNo increments trailing numbers preserving zero padding', () => {
  assert.equal(suggestNextEpisodeNo('Ep 14'), 'Ep 15');
  assert.equal(suggestNextEpisodeNo('Ep 08'), 'Ep 09');
  assert.equal(suggestNextEpisodeNo('Ep 09'), 'Ep 10');
  assert.equal(suggestNextEpisodeNo('21'), '22');
  assert.equal(suggestNextEpisodeNo('Intro'), '');
});

test('multi-episode duration math clamps seconds and sums cleanly', () => {
  assert.equal(computeDurationSeconds(4, 75), 299);
  assert.equal(clampSeconds(99), 59);
  const sum = sumEpisodesDuration([
    { durationMin: 2, durationSec: 15 },
    { durationMin: 3, durationSec: 20 },
    { durationMin: 1, durationSec: 0 },
  ]);
  assert.equal(sum, 395); // 6m 35s
  assert.equal(formatDurationClock(395), '06:35');
  assert.equal(formatFullDuration(3665), '01h 01m 05s');
  assert.deepEqual(formatHeroDuration(67335), { main: '18h 42m', seconds: ':15s' });
});

test('formatEpisodesBreakdown renders exact CSV/table breakdown string', () => {
  const str = formatEpisodesBreakdown([
    makeEp('Ep 14', 2, 15, '1'),
    makeEp('Ep 15', 3, 20, '2'),
  ]);
  assert.equal(str, 'Ep 14 (02:15); Ep 15 (03:20)');
});

test('calculateMonthlySummary counts individual episodes across active days', () => {
  const logs = [
    makeLog({
      id: '1',
      date: '2026-11-30',
      episodes: [makeEp('Ep 14', 3, 0, 'a'), makeEp('Ep 15', 3, 0, 'b')],
    }),
    makeLog({
      id: '2',
      date: '2026-11-28',
      episodes: [makeEp('Ep 13', 6, 0, 'c')],
    }),
    makeLog({
      id: '3',
      date: '2026-10-15',
      episodes: [makeEp('Ep 01', 10, 0, 'd')],
    }),
  ];

  // Nov total = 12 min = 720s across 2 active days, 3 episodes
  const summary = calculateMonthlySummary(logs, 2026, 10, 60);
  assert.equal(summary.totalSeconds, 720);
  assert.equal(summary.episodeCount, 3);
  assert.equal(summary.logCount, 2);
  assert.equal(summary.activeDaysCount, 2);
  assert.equal(summary.avgDailySeconds, 360);
  assert.equal(summary.goalPercent, 20);
});

test('calculateDaySummary sums all episodes on a date and supports excluding an editing log', () => {
  const logs = [
    makeLog({ id: 'a', date: '2026-11-30', episodes: [makeEp('Ep 14', 4, 0, '1')] }),
    makeLog({ id: 'b', date: '2026-11-30', episodes: [makeEp('Ep 15', 2, 30, '2'), makeEp('Ep 16', 1, 30, '3')] }),
  ];
  const full = calculateDaySummary(logs, '2026-11-30');
  assert.equal(full.totalSeconds, 480);
  assert.equal(full.episodeCount, 3);

  const excludingB = calculateDaySummary(logs, '2026-11-30', 'b');
  assert.equal(excludingB.totalSeconds, 240);
  assert.equal(excludingB.episodeCount, 1);
});

test('filterHistoryLogs supports presets, custom range, brand, show, and text search across free-text fields', () => {
  const logs = [
    makeLog({
      id: '1',
      date: '2026-11-30',
      brand: 'KukuFM',
      show: 'Rahasya Nagar',
      creations: 'Lip-sync detective monologue',
    }),
    makeLog({
      id: '2',
      date: '2026-11-25',
      brand: 'Story TV',
      show: 'Mahabharat AI',
      extraCorrections: 'Producer armor color fix',
    }),
    makeLog({
      id: '3',
      date: '2026-10-12',
      brand: 'Pocket FM',
      show: 'Silent Witness',
    }),
  ];

  const thisMonth = filterHistoryLogs(logs, {
    preset: 'this_month',
    customStart: '',
    customEnd: '',
    brand: 'All',
    show: 'All',
    searchQuery: '',
    todayIso: '2026-11-30',
  });
  assert.equal(thisMonth.length, 2);

  const searchExtra = filterHistoryLogs(logs, {
    preset: 'all',
    customStart: '',
    customEnd: '',
    brand: 'All',
    show: 'All',
    searchQuery: 'armor color',
    todayIso: '2026-11-30',
  });
  assert.equal(searchExtra.length, 1);
  assert.equal(searchExtra[0].id, '2');

  const grouped = groupLogsByDate(thisMonth);
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].date, '2026-11-30');

  const filteredSummary = calculateFilteredSummary(thisMonth);
  assert.equal(filteredSummary.activeDays, 2);
});

test('calculateDailyStreak and dashboard filters work with multi-episode logs', () => {
  const logs = [
    makeLog({ id: '1', date: '2026-11-30' }),
    makeLog({ id: '2', date: '2026-11-29' }),
  ];
  assert.equal(calculateDailyStreak(logs, '2026-11-30'), 2);

  const filtered = filterDashboardLogs(logs, {
    brand: 'KukuFM',
    searchQuery: 'Rahasya',
    selectedDateIso: '2026-11-30',
    showWholeMonth: false,
    year: 2026,
    monthIndex: 10,
  });
  assert.equal(filtered.length, 1);
});

test('validateWorkLogDraft enforces required brand, show, and valid episode/output data', () => {
  const invalid = validateWorkLogDraft({
    date: '2026-11-30',
    brand: '',
    show: '',
    episodes: [{ id: '1', episodeNo: '', durationMin: 0, durationSec: 0 }],
    creations: '',
    corrections: '',
    extraCorrections: '',
    description: '',
  });
  assert.ok(invalid.brand);
  assert.ok(invalid.show);
  assert.ok(invalid.episodes);

  const valid = validateWorkLogDraft({
    date: '2026-11-30',
    brand: 'KukuFM',
    show: 'Rahasya Nagar',
    episodes: [{ id: '1', episodeNo: 'Ep 14', durationMin: 4, durationSec: 35 }],
    creations: 'Opening sequence',
    corrections: '',
    extraCorrections: '',
    description: '',
  });
  assert.deepEqual(valid, {});
});

test('filterLogsForExport filters by specific month, custom date range, brand, and duration range', () => {
  const logs = [
    makeLog({
      id: 'l1',
      date: '2026-12-03',
      brand: 'KukuFM',
      episodes: [makeEp('Ep 01', 4, 30, 'e1')], // 4.5m = 270s
    }),
    makeLog({
      id: 'l2',
      date: '2026-12-10',
      brand: 'Story TV',
      episodes: [makeEp('Ep 02', 12, 0, 'e2')], // 12m = 720s
    }),
    makeLog({
      id: 'l3',
      date: '2026-11-28',
      brand: 'KukuFM',
      episodes: [makeEp('Ep 03', 8, 0, 'e3')], // 8m = 480s
    }),
  ];

  const baseConfig: ExportFilterConfig = {
    format: 'pdf',
    timeScope: 'specific_month',
    specificMonthYear: '2026-12',
    customStart: '',
    customEnd: '',
    useDurationFilter: false,
    minDurationMin: '',
    maxDurationMin: '',
    brand: 'All',
  };

  const decLogs = filterLogsForExport(logs, baseConfig, '2026-12-15');
  assert.equal(decLogs.length, 2);

  const durationFiltered = filterLogsForExport(
    logs,
    {
      ...baseConfig,
      timeScope: 'all',
      useDurationFilter: true,
      minDurationMin: '5',
      maxDurationMin: '10',
    },
    '2026-12-15'
  );
  assert.equal(durationFiltered.length, 1);
  assert.equal(durationFiltered[0].id, 'l3');

  const customRange = filterLogsForExport(
    logs,
    {
      ...baseConfig,
      timeScope: 'custom_range',
      customStart: '2026-12-01',
      customEnd: '2026-12-05',
      brand: 'KukuFM',
    },
    '2026-12-15'
  );
  assert.equal(customRange.length, 1);
  assert.equal(customRange[0].id, 'l1');
});

test('buildExportFilename and describeExportScope produce clean filenames and labels', () => {
  const monthCfg: ExportFilterConfig = {
    format: 'pdf',
    timeScope: 'specific_month',
    specificMonthYear: '2026-12',
    customStart: '',
    customEnd: '',
    useDurationFilter: true,
    minDurationMin: '5',
    maxDurationMin: '20',
    brand: 'All',
  };
  assert.equal(buildExportFilename(monthCfg, 'pdf'), 'FrameLog_Dec_2026.pdf');
  const scope = describeExportScope(monthCfg, '2026-12-15');
  assert.equal(scope.rangeLabel, 'Dec 2026');
  assert.equal(scope.durationLabel, '5m - 20m per entry');

  const customCfg: ExportFilterConfig = {
    ...monthCfg,
    timeScope: 'custom_range',
    customStart: '2026-12-01',
    customEnd: '2026-12-15',
    useDurationFilter: false,
  };
  assert.equal(
    buildExportFilename(customCfg, 'xlsx'),
    'FrameLog_2026-12-01_to_2026-12-15.xlsx'
  );

  const allCfg: ExportFilterConfig = {
    ...monthCfg,
    timeScope: 'all',
    useDurationFilter: false,
  };
  assert.equal(buildExportFilename(allCfg, 'csv'), 'FrameLog_AllTime.csv');
});

test('filterLogsByInsightsPeriod filters this_month, last_30_days, this_week, and all accurately', () => {
  const logs = [
    makeLog({ id: 'today', date: '2026-11-30' }),
    makeLog({ id: 'week', date: '2026-11-29' }),
    makeLog({ id: 'nov-early', date: '2026-11-04' }),
    makeLog({ id: 'oct-old', date: '2026-10-15' }),
  ];

  assert.equal(filterLogsByInsightsPeriod(logs, 'this_week', '2026-11-30').length, 2);
  assert.equal(filterLogsByInsightsPeriod(logs, 'this_month', '2026-11-30').length, 3);
  assert.equal(filterLogsByInsightsPeriod(logs, 'last_30_days', '2026-11-30').length, 3);
  assert.equal(filterLogsByInsightsPeriod(logs, 'all', '2026-11-30').length, 4);
});

test('calculateLongestStreak finds maximum consecutive days across gaps', () => {
  const logs = [
    makeLog({ id: '1', date: '2026-11-01' }),
    makeLog({ id: '2', date: '2026-11-02' }),
    makeLog({ id: '3', date: '2026-11-03' }),
    makeLog({ id: '4', date: '2026-11-03' }), // duplicate day shouldn't double-count
    makeLog({ id: '5', date: '2026-11-10' }),
    makeLog({ id: '6', date: '2026-11-11' }),
  ];
  assert.equal(calculateLongestStreak(logs), 3);
  assert.equal(calculateLongestStreak([]), 0);
});

test('calculateMonthlyPace computes remaining hours and daily pace needed', () => {
  const logs = [
    makeLog({
      id: '1',
      date: '2026-11-20',
      episodes: [makeEp('Ep 01', 60, 0, 'e1')], // 1 hour = 3600s
    }),
  ];
  // Goal = 11 hours (660 min), today = Nov 21 (10 days left inclusive: 21..30)
  // Remaining = 10 hours = 36000s => 3600s/day (60m/day)
  const pace = calculateMonthlyPace(logs, '2026-11-21', 660);
  assert.equal(pace.daysLeftInMonth, 10);
  assert.equal(pace.remainingSeconds, 36000);
  assert.equal(pace.dailyPaceNeededSeconds, 3600);
  assert.equal(pace.isGoalMet, false);
});

test('buildActivityHeatmap produces 91-day grid with valid intensity levels and future flags', () => {
  const logs = [
    makeLog({ id: '1', date: '2026-11-30', episodes: [makeEp('Ep 01', 45, 0, 'a')] }),
    makeLog({ id: '2', date: '2026-11-29', episodes: [makeEp('Ep 02', 10, 0, 'b')] }),
  ];
  const grid = buildActivityHeatmap(logs, '2026-11-30', 13);
  assert.equal(grid.length, 91);

  const todayCell = grid.find((d) => d.iso === '2026-11-30');
  assert.ok(todayCell);
  assert.equal(todayCell.level, 4);
  assert.equal(todayCell.isFuture, false);

  const prevCell = grid.find((d) => d.iso === '2026-11-29');
  assert.ok(prevCell);
  assert.equal(prevCell.level, 1);
});

test('buildDailyOutputSeries and getTopShowsBreakdown aggregate durations cleanly', () => {
  const logs = [
    makeLog({
      id: '1',
      date: '2026-11-30',
      brand: 'KukuFM',
      show: 'Rahasya Nagar',
      episodes: [makeEp('Ep 14', 10, 0, 'a'), makeEp('Ep 15', 5, 0, 'b')],
    }),
    makeLog({
      id: '2',
      date: '2026-11-29',
      brand: 'Story TV',
      show: 'Mahabharat AI',
      episodes: [makeEp('Ep 01', 5, 0, 'c')],
    }),
  ];

  const weekSeries = buildDailyOutputSeries(logs, 'this_week', '2026-11-30');
  assert.equal(weekSeries.length, 7);
  const nov30 = weekSeries.find((p) => p.date === '2026-11-30');
  assert.equal(nov30?.minutes, 15);
  assert.equal(nov30?.episodeCount, 2);

  const topShows = getTopShowsBreakdown(logs);
  assert.equal(topShows.length, 2);
  assert.equal(topShows[0].show, 'Rahasya Nagar');
  assert.equal(topShows[0].sharePercent, 75);
  assert.equal(topShows[1].show, 'Mahabharat AI');
  assert.equal(topShows[1].sharePercent, 25);
});

