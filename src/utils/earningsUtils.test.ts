import test from 'node:test';
import assert from 'node:assert/strict';
import type { BillingRateConfig, WorkLog } from '../types/workLog';
import {
  calculateLogEarnings,
  calculateWalletSummary,
  formatCurrency,
  formatCurrencyPdf,
  normalizeBillingRateConfig,
} from './earningsUtils';

function makeLog(overrides: Partial<WorkLog> = {}): WorkLog {
  const dur = overrides.totalDurationSeconds ?? 300;
  return {
    id: overrides.id ?? 'l1',
    date: overrides.date ?? '2026-12-02',
    brand: overrides.brand ?? 'KukuFM',
    show: overrides.show ?? 'Rahasya Nagar',
    episodes: overrides.episodes ?? [
      { id: 'e1', episodeNo: 'Ep 1', durationMin: 5, durationSec: 0, durationSeconds: dur },
    ],
    totalDurationSeconds: dur,
    creations: '',
    corrections: '',
    extraCorrections: '',
    description: '',
    createdAt: 1000,
    updatedAt: 1000,
  };
}

test('calculateLogEarnings supports Per Minute, Per Second, Per Episode and Brand Overrides', () => {
  const log = makeLog({
    brand: 'KukuFM',
    totalDurationSeconds: 150, // 2.5 mins
    episodes: [
      { id: 'e1', episodeNo: 'Ep 1', durationMin: 1, durationSec: 30, durationSeconds: 90 },
      { id: 'e2', episodeNo: 'Ep 2', durationMin: 1, durationSec: 0, durationSeconds: 60 },
    ],
  });

  const perMin: BillingRateConfig = {
    currency: 'INR',
    pricingMode: 'per_minute',
    baseRate: 200,
    brandOverrides: {},
  };
  assert.equal(calculateLogEarnings(log, perMin), 500);

  const perSec: BillingRateConfig = {
    currency: 'INR',
    pricingMode: 'per_second',
    baseRate: 4,
    brandOverrides: {},
  };
  assert.equal(calculateLogEarnings(log, perSec), 600);

  const perEp: BillingRateConfig = {
    currency: 'USD',
    pricingMode: 'per_episode',
    baseRate: 25,
    brandOverrides: {},
  };
  assert.equal(calculateLogEarnings(log, perEp), 50);

  // Case-insensitive per-brand rate override
  const withOverride: BillingRateConfig = {
    currency: 'INR',
    pricingMode: 'per_minute',
    baseRate: 200,
    brandOverrides: { kukufm: 300 },
  };
  assert.equal(calculateLogEarnings(log, withOverride), 750);
});

test('calculateWalletSummary aggregates Today, This Week, This Month, and All-Time accurately', () => {
  const config: BillingRateConfig = {
    currency: 'INR',
    pricingMode: 'per_minute',
    baseRate: 100,
    brandOverrides: { 'Story TV': 200 },
  };

  // Today = Wed 2026-12-02 (Sun-Sat week is 2026-11-29 to 2026-12-05)
  const logs: WorkLog[] = [
    makeLog({ id: 'today', date: '2026-12-02', brand: 'KukuFM', totalDurationSeconds: 180 }), // 3 min * 100 = 300
    makeLog({ id: 'yest', date: '2026-12-01', brand: 'Story TV', totalDurationSeconds: 120 }), // 2 min * 200 = 400
    makeLog({ id: 'prevMonthSameWeek', date: '2026-11-30', brand: 'KukuFM', totalDurationSeconds: 60 }), // 1 min * 100 = 100
    makeLog({ id: 'oldMonth', date: '2026-10-15', brand: 'YouTube', totalDurationSeconds: 600 }), // 10 min * 100 = 1000
  ];

  const summary = calculateWalletSummary(logs, config, '2026-12-02');
  assert.equal(summary.todayEarnings, 300);
  assert.equal(summary.thisWeekEarnings, 800); // Dec 2 + Dec 1 + Nov 30
  assert.equal(summary.thisMonthEarnings, 700); // Dec 2 + Dec 1
  assert.equal(summary.allTimeEarnings, 1800);
  assert.equal(summary.byBrandThisMonth[0].brand, 'Story TV');
  assert.equal(summary.byBrandThisMonth[0].earnings, 400);
  assert.equal(summary.byBrandThisMonth[0].isCustomRate, true);
});

test('currency formatting and config normalization handle edge cases', () => {
  assert.equal(formatCurrency(18450, 'INR'), '₹18,450');
  assert.equal(formatCurrency(125.5, 'USD'), '$125.50');
  assert.equal(formatCurrencyPdf(18450, 'INR'), 'INR 18,450');

  const norm = normalizeBillingRateConfig({
    currency: 'EUR',
    pricingMode: 'per_episode',
    baseRate: -50,
    brandOverrides: { KukuFM: 400, Bad: -10 },
  });
  assert.equal(norm.currency, 'EUR');
  assert.equal(norm.baseRate, 0);
  assert.deepEqual(norm.brandOverrides, { KukuFM: 400 });
});
