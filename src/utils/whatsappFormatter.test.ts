import test from 'node:test';
import assert from 'node:assert/strict';
import type { WorkLog } from '../types/workLog';
import {
  buildWhatsAppShareUrl,
  formatDailyWhatsAppUpdate,
  formatSingleLogWhatsAppUpdate,
} from './whatsappFormatter';

const sampleLogA: WorkLog = {
  id: 'log_1',
  date: '2026-12-01',
  brand: 'KukuFM',
  show: 'Shadow Realm',
  episodes: [
    { id: 'ep1', episodeNo: 'Ep 14', durationMin: 2, durationSec: 15, durationSeconds: 135 },
    { id: 'ep2', episodeNo: 'Ep 15', durationMin: 3, durationSec: 40, durationSeconds: 220 },
  ],
  totalDurationSeconds: 355,
  creations: 'Generated 18 keyframes with consistent lighting',
  corrections: '',
  extraCorrections: '',
  description: 'Ready for client review',
  createdAt: 1000,
  updatedAt: 1000,
};

const sampleLogB: WorkLog = {
  id: 'log_2',
  date: '2026-12-01',
  brand: 'Pocket FM',
  show: 'Chronicles of Dawn',
  episodes: [
    { id: 'ep3', episodeNo: 'Ep 08', durationMin: 62, durationSec: 10, durationSeconds: 3730 },
  ],
  totalDurationSeconds: 3730,
  creations: '',
  corrections: 'Lip-sync re-render on scene 4',
  extraCorrections: 'Fixed audio ducking at 01:22',
  description: '',
  createdAt: 2000,
  updatedAt: 2000,
};

test('formatDailyWhatsAppUpdate formats multiple entries, skips empty fields, and totals hours/mins/secs', () => {
  const msg = formatDailyWhatsAppUpdate('2026-12-01', [sampleLogB, sampleLogA]);

  assert.ok(msg.startsWith('*Daily Work Update — Tue, Dec 1, 2026*\n━━━━━━━━━━━━━━\n'));
  assert.ok(msg.includes('*KukuFM* — Shadow Realm'));
  assert.ok(msg.includes('• Ep 14 — 02:15'));
  assert.ok(msg.includes('• Ep 15 — 03:40'));
  assert.ok(msg.includes('*Creations:* Generated 18 keyframes with consistent lighting'));
  assert.ok(msg.includes('*Description:* Ready for client review'));
  assert.ok(msg.includes('*Pocket FM* — Chronicles of Dawn'));
  assert.ok(msg.includes('*Corrections:* Lip-sync re-render on scene 4'));
  assert.ok(msg.includes('*Extra Corrections:* Fixed audio ducking at 01:22'));

  // Empty fields in logA must not appear inside logA block
  const [logABlock] = msg.split('*Pocket FM* — Chronicles of Dawn');
  assert.equal(logABlock.includes('*Corrections:*'), false);
  assert.equal(logABlock.includes('*Extra Corrections:*'), false);

  // Totals: 3 episodes, 355 + 3730 = 4085s = 01h 08m 05s
  assert.ok(msg.includes('*Total Episodes:* 3'));
  assert.ok(msg.includes('*Total Duration:* 01h 08m 05s'));
});

test('formatSingleLogWhatsAppUpdate formats a single entry under 1 hour cleanly', () => {
  const msg = formatSingleLogWhatsAppUpdate(sampleLogA);
  assert.ok(msg.includes('*Total Episodes:* 2'));
  assert.ok(msg.includes('*Total Duration:* 05m 55s'));
  assert.equal(msg.includes('*Corrections:*'), false);
  assert.equal(msg.includes('*Extra Corrections:*'), false);
});

test('buildWhatsAppShareUrl encodes text cleanly for wa.me', () => {
  const url = buildWhatsAppShareUrl('*Daily Work Update*\n• Ep 01 — 02:00');
  assert.ok(url.startsWith('https://wa.me/?text='));
  assert.equal(decodeURIComponent(url.replace('https://wa.me/?text=', '')), '*Daily Work Update*\n• Ep 01 — 02:00');
});
