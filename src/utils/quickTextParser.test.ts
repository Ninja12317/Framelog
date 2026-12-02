import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adjustDurationByDelta,
  normalizeSpokenNumbers,
  parseQuickWorkText,
} from './quickTextParser';

const parseOpts = {
  knownBrands: ['KukuFM', 'Story TV', 'Pocket FM', 'YouTube'],
  knownShows: [
    { brand: 'KukuFM', show: 'Rahasya Nagar' },
    { brand: 'Story TV', show: 'Mahabharat AI' },
  ],
  todayIso: '2026-12-02',
};

test('adjustDurationByDelta clamps at 00:00 and carries seconds across minute boundaries', () => {
  assert.deepEqual(adjustDurationByDelta(0, 5, -10), { durationMin: 0, durationSec: 0 });
  assert.deepEqual(adjustDurationByDelta(1, 55, 10), { durationMin: 2, durationSec: 5 });
  assert.deepEqual(adjustDurationByDelta(2, 5, -10), { durationMin: 1, durationSec: 55 });
});

test('normalizeSpokenNumbers converts spoken words into digits cleanly', () => {
  const out = normalizeSpokenNumbers(
    'episode fifteen, two minutes twenty seconds, one correction'
  );
  assert.equal(out, 'episode 15, 2 minutes 20 seconds, 1 correction');
});

test('parseQuickWorkText parses voice transcript with spoken numbers and corrections', () => {
  const result = parseQuickWorkText(
    'Rahasya Nagar episode fifteen, two minutes twenty seconds, one correction',
    parseOpts
  );

  assert.equal(result.hasAnyMatch, true);
  assert.equal(result.brand, 'KukuFM');
  assert.equal(result.show, 'Rahasya Nagar');
  assert.equal(result.episodes.length, 1);
  assert.deepEqual(result.episodes[0], {
    episodeNo: 'Ep 15',
    durationMin: 2,
    durationSec: 20,
  });
  assert.equal(result.corrections, '1');
});

test('parseQuickWorkText parses multi-episode WhatsApp updates and diverse duration formats', () => {
  const whatsappText = `
*Daily Work Update — Yesterday*
*Story TV* — Mahabharat AI
• Ep 14 2:30
• Episode 15 - 01:45
• EP#16 (2m 10s)
17 -> 3 min 20 sec
Ep 18 100 sec
*Creations:* 4 scenes
*Corrections:* Audio sync pass
*Extra Corrections:* Client intro re-render
*Description:* Delivered batch
`;

  const result = parseQuickWorkText(whatsappText, parseOpts);

  assert.equal(result.date, '2026-12-01');
  assert.equal(result.brand, 'Story TV');
  assert.equal(result.show, 'Mahabharat AI');
  assert.equal(result.episodes.length, 5);
  assert.deepEqual(result.episodes[0], { episodeNo: 'Ep 14', durationMin: 2, durationSec: 30 });
  assert.deepEqual(result.episodes[1], { episodeNo: 'Ep 15', durationMin: 1, durationSec: 45 });
  assert.deepEqual(result.episodes[2], { episodeNo: 'Ep 16', durationMin: 2, durationSec: 10 });
  assert.deepEqual(result.episodes[3], { episodeNo: 'Ep 17', durationMin: 3, durationSec: 20 });
  assert.deepEqual(result.episodes[4], { episodeNo: 'Ep 18', durationMin: 1, durationSec: 40 });
  assert.equal(result.creations, '4 scenes');
  assert.equal(result.corrections, 'Audio sync pass');
  assert.equal(result.extraCorrections, 'Client intro re-render');
  assert.equal(result.description, 'Delivered batch');
});

test('parseQuickWorkText parses explicit dates like 03/12/2026 and 3 Dec', () => {
  const r1 = parseQuickWorkText('03/12/2026 Ep 4 2:00', parseOpts);
  assert.equal(r1.date, '2026-12-03');
  assert.equal(r1.dateExplicit, true);

  const r2 = parseQuickWorkText('3 Dec Ep 5 1:30', parseOpts);
  assert.equal(r2.date, '2026-12-03');
  assert.equal(r2.episodes[0]?.durationMin, 1);
  assert.equal(r2.episodes[0]?.durationSec, 30);
});
