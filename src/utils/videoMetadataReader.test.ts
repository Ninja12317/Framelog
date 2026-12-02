import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractEpisodeFromFilename,
  matchBrandAndShowFromFilename,
  splitDurationSeconds,
} from './videoMetadataReader';

test('extractEpisodeFromFilename parses diverse creator naming conventions', () => {
  assert.equal(extractEpisodeFromFilename('RoyalRevenge_Ep14.mp4'), 'Ep 14');
  assert.equal(extractEpisodeFromFilename('Episode_09_final.mov'), 'Ep 09');
  assert.equal(extractEpisodeFromFilename('S01E12_cut.mp4'), 'Ep 12');
  assert.equal(extractEpisodeFromFilename('EP-7.webm'), 'Ep 7');
  assert.equal(extractEpisodeFromFilename('14_final_render.mp4'), 'Ep 14');
  assert.equal(extractEpisodeFromFilename('intro_trailer_v2.mp4'), '');
});

test('matchBrandAndShowFromFilename matches known shows and brands ignoring separators', () => {
  const knownBrands = ['KukuFM', 'Story TV', 'Pocket FM'];
  const knownShows = [
    { brand: 'KukuFM', show: 'Rahasya Nagar' },
    { brand: 'Story TV', show: 'Royal Revenge' },
  ];

  const match1 = matchBrandAndShowFromFilename('RoyalRevenge_Ep14.mp4', knownBrands, knownShows);
  assert.deepEqual(match1, { brand: 'Story TV', show: 'Royal Revenge' });

  const match2 = matchBrandAndShowFromFilename('KukuFM_Promo_Ep02.mov', knownBrands, knownShows);
  assert.deepEqual(match2, { brand: 'KukuFM', show: undefined });
});

test('splitDurationSeconds splits and clamps cleanly', () => {
  assert.deepEqual(splitDurationSeconds(161), { durationMin: 2, durationSec: 41 });
  assert.deepEqual(splitDurationSeconds(0), { durationMin: 0, durationSec: 0 });
  assert.deepEqual(splitDurationSeconds(-5), { durationMin: 0, durationSec: 0 });
});
