import test from 'node:test';
import assert from 'node:assert/strict';
import type { BillingRateConfig, WorkLog } from '../types/workLog';
import {
  buildInvoiceCsvString,
  buildInvoiceData,
  buildInvoiceWhatsAppText,
  generateInvoiceNumber,
} from './invoiceGenerator';

const sampleRate: BillingRateConfig = {
  currency: 'INR',
  pricingMode: 'per_minute',
  baseRate: 250,
  brandOverrides: { 'Story TV': 300 },
  upiOrPaymentNote: 'nihal@upi',
};

const sampleLogs: WorkLog[] = [
  {
    id: 'l1',
    date: '2026-12-01',
    brand: 'KukuFM',
    show: 'Rahasya Nagar',
    episodes: [
      { id: 'e1', episodeNo: 'Ep 13', durationMin: 4, durationSec: 0, durationSeconds: 240 },
      { id: 'e2', episodeNo: 'Ep 14', durationMin: 2, durationSec: 0, durationSeconds: 120 },
    ],
    totalDurationSeconds: 360, // 6 mins * 250 = 1500
    creations: '',
    corrections: '',
    extraCorrections: '',
    description: '',
    createdAt: 1000,
    updatedAt: 1000,
  },
  {
    id: 'l2',
    date: '2026-12-02',
    brand: 'Story TV',
    show: 'Mahabharat AI',
    episodes: [
      { id: 'e3', episodeNo: 'Ep 09', durationMin: 5, durationSec: 0, durationSeconds: 300 },
    ],
    totalDurationSeconds: 300, // 5 mins * 300 = 1500
    creations: '',
    corrections: '',
    extraCorrections: '',
    description: '',
    createdAt: 2000,
    updatedAt: 2000,
  },
  {
    id: 'l3',
    date: '2026-11-15',
    brand: 'KukuFM',
    show: 'Old Show',
    episodes: [
      { id: 'e4', episodeNo: 'Ep 01', durationMin: 3, durationSec: 0, durationSeconds: 180 },
    ],
    totalDurationSeconds: 180,
    creations: '',
    corrections: '',
    extraCorrections: '',
    description: '',
    createdAt: 500,
    updatedAt: 500,
  },
];

test('generateInvoiceNumber formats FL-YYYY-MMDD cleanly', () => {
  assert.equal(generateInvoiceNumber('2026-12-02'), 'FL-2026-1202');
});

test('buildInvoiceData filters by date preset and brand and calculates grand total', () => {
  const data = buildInvoiceData(
    sampleLogs,
    sampleRate,
    {
      preset: 'this_month',
      customStart: '',
      customEnd: '',
      brandFilter: 'All',
      showFilter: 'All',
      clientName: 'Studio Client',
      creatorName: 'Nihal Pawar',
      invoiceNumber: 'FL-2026-1202',
      paymentNote: 'nihal@upi',
    },
    '2026-12-02'
  );

  assert.equal(data.items.length, 2);
  assert.equal(data.totalEpisodes, 3);
  assert.equal(data.totalSeconds, 660);
  assert.equal(data.totalDurationClock, '11:00');
  assert.equal(data.grandTotal, 3000);

  // Filter to single brand
  const kukuOnly = buildInvoiceData(
    sampleLogs,
    sampleRate,
    {
      preset: 'this_month',
      customStart: '',
      customEnd: '',
      brandFilter: 'KukuFM',
      showFilter: 'All',
      clientName: 'KukuFM Team',
      creatorName: 'Nihal',
      invoiceNumber: 'FL-2026-1202',
      paymentNote: '',
    },
    '2026-12-02'
  );
  assert.equal(kukuOnly.items.length, 1);
  assert.equal(kukuOnly.grandTotal, 1500);
});

test('CSV and WhatsApp invoice serializers include itemized totals and payment note', () => {
  const data = buildInvoiceData(
    sampleLogs,
    sampleRate,
    {
      preset: 'this_month',
      customStart: '',
      customEnd: '',
      brandFilter: 'All',
      showFilter: 'All',
      clientName: 'Kuku, Media "Corp"',
      creatorName: 'Nihal Pawar',
      invoiceNumber: 'FL-2026-1202',
      paymentNote: 'nihal@upi',
    },
    '2026-12-02'
  );

  const csv = buildInvoiceCsvString(data);
  assert.ok(csv.includes('"Kuku, Media ""Corp"""'));
  assert.ok(csv.includes('GRAND TOTAL'));
  assert.ok(csv.includes('3000.00'));

  const wa = buildInvoiceWhatsAppText(data);
  assert.ok(wa.includes('*INVOICE — FL-2026-1202*'));
  assert.ok(wa.includes('₹3,000'));
  assert.ok(wa.includes('nihal@upi'));
});
