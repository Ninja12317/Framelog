import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDockPillTransform,
  computeSheetDragY,
  formatSavedDelta,
  parseOdometerChars,
  parseStoredMotionPreference,
  resolveReducedMotion,
  shouldDismissSheet,
} from './motionPhysics';

test('parseStoredMotionPreference defaults cleanly to system', () => {
  assert.equal(parseStoredMotionPreference(null), 'system');
  assert.equal(parseStoredMotionPreference(''), 'system');
  assert.equal(parseStoredMotionPreference('invalid'), 'system');
  assert.equal(parseStoredMotionPreference('system'), 'system');
  assert.equal(parseStoredMotionPreference('on'), 'on');
  assert.equal(parseStoredMotionPreference('off'), 'off');
});

test('resolveReducedMotion honors explicit overrides and follows OS when system', () => {
  assert.equal(resolveReducedMotion('system', false), false);
  assert.equal(resolveReducedMotion('system', true), true);
  assert.equal(resolveReducedMotion('on', false), true);
  assert.equal(resolveReducedMotion('on', true), true);
  assert.equal(resolveReducedMotion('off', true), false);
  assert.equal(resolveReducedMotion('off', false), false);
});

test('computeDockPillTransform tracks 1:1 with elastic 1.22x stretch peaking at 50% drag', () => {
  const rest = computeDockPillTransform(1, 5, 0, false);
  assert.equal(rest.translatePercent, 100);
  assert.equal(rest.scaleX, 1);

  const mid = computeDockPillTransform(1, 5, 0.5, false);
  assert.equal(mid.translatePercent, 150);
  assert.ok(Math.abs(mid.scaleX - 1.22) < 0.0001);

  const landed = computeDockPillTransform(1, 5, 1, false);
  assert.equal(landed.translatePercent, 200);
  assert.ok(Math.abs(landed.scaleX - 1) < 0.0001);

  // Clamps cleanly at edges without over-stretching
  const leftEdge = computeDockPillTransform(0, 5, -0.5, false);
  assert.equal(leftEdge.translatePercent, 0);
  assert.equal(leftEdge.scaleX, 1);

  const rightEdge = computeDockPillTransform(4, 5, 0.5, false);
  assert.equal(rightEdge.translatePercent, 400);
  assert.equal(rightEdge.scaleX, 1);
});

test('computeDockPillTransform snaps with zero stretch when reducedMotion is active', () => {
  const reduced = computeDockPillTransform(2, 5, 0.5, true);
  assert.equal(reduced.translatePercent, 200);
  assert.equal(reduced.scaleX, 1);
  assert.equal(reduced.transform, 'translate3d(200.000%, 0, 0) scaleX(1)');
});

test('computeSheetDragY tracks downward 1:1 and applies 0.15x upward rubber-band', () => {
  assert.equal(computeSheetDragY(0), 0);
  assert.equal(computeSheetDragY(120), 120);
  assert.ok(Math.abs(computeSheetDragY(-100) - -15) < 0.0001);
});

test('shouldDismissSheet dismisses past 30% height or fast downward flick', () => {
  assert.equal(shouldDismissSheet(0, 0, 500), false);
  assert.equal(shouldDismissSheet(-40, -1, 500), false);
  assert.equal(shouldDismissSheet(100, 0.1, 500), false);
  assert.equal(shouldDismissSheet(155, 0.1, 500), true); // > 30% of 500
  assert.equal(shouldDismissSheet(48, 0.7, 500), true); // fast downward flick
  assert.equal(shouldDismissSheet(20, 0.9, 500), false); // too short even if fast
});

test('parseOdometerChars separates digits from static punctuation and units', () => {
  const tokens = parseOdometerChars('12:09d 85%');
  assert.equal(tokens.length, 10);
  assert.deepEqual(
    tokens.map((t) => [t.char, t.isDigit, t.digit]),
    [
      ['1', true, 1],
      ['2', true, 2],
      [':', false, null],
      ['0', true, 0],
      ['9', true, 9],
      ['d', false, null],
      [' ', false, null],
      ['8', true, 8],
      ['5', true, 5],
      ['%', false, null],
    ]
  );
});

test('formatSavedDelta formats duration seconds cleanly as +MM:SS', () => {
  assert.equal(formatSavedDelta(160), '+02:40');
  assert.equal(formatSavedDelta(0), '+00:00');
  assert.equal(formatSavedDelta(5), '+00:05');
  assert.equal(formatSavedDelta(615), '+10:15');
  assert.equal(formatSavedDelta(3665), '+61:05');
});
