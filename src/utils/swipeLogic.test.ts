import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TAB_ORDER,
  computeDraggedOffset,
  decideSwipeAxis,
  resolveSwipeCommit,
} from './swipeLogic';

test('TAB_ORDER maintains exact 5-tab architecture', () => {
  assert.deepEqual(TAB_ORDER, ['dashboard', 'log', 'history', 'insights', 'teams']);
});

test('decideSwipeAxis locks horizontal only when deltaX > deltaY * 1.35 and > 14px', () => {
  assert.equal(decideSwipeAxis(10, 2), 'undecided');
  assert.equal(decideSwipeAxis(18, 15), 'undecided'); // 18 <= 15 * 1.35 (20.25)
  assert.equal(decideSwipeAxis(22, 10), 'horizontal'); // 22 > 13.5 and > 14
  assert.equal(decideSwipeAxis(-30, 8), 'horizontal');
  assert.equal(decideSwipeAxis(6, 16), 'vertical');
  assert.equal(decideSwipeAxis(-12, -20), 'vertical');
});

test('computeDraggedOffset applies edge resistance on first and last tabs', () => {
  const leftEdge = computeDraggedOffset(120, 0, 5, 390);
  assert.ok(leftEdge > 0 && leftEdge <= 44);

  const rightEdge = computeDraggedOffset(-160, 4, 5, 390);
  assert.ok(rightEdge < 0 && rightEdge >= -44);

  const normalDrag = computeDraggedOffset(-80, 1, 5, 390);
  assert.equal(normalDrag, -80);
});

test('resolveSwipeCommit triggers on >22% distance or fast flick velocity', () => {
  // Swiping left past 22% of 390px (85.8px) -> next tab (+1)
  assert.equal(
    resolveSwipeCommit({
      deltaX: -95,
      velocityX: -0.15,
      currentIndex: 0,
      totalTabs: 5,
      viewportWidth: 390,
    }),
    1
  );

  // Fast flick right (vx > 0.45 px/ms) -> prev tab (-1)
  assert.equal(
    resolveSwipeCommit({
      deltaX: 40,
      velocityX: 0.62,
      currentIndex: 2,
      totalTabs: 5,
      viewportWidth: 390,
    }),
    -1
  );

  // Short slow drag -> snap back (0)
  assert.equal(
    resolveSwipeCommit({
      deltaX: -45,
      velocityX: -0.1,
      currentIndex: 1,
      totalTabs: 5,
      viewportWidth: 390,
    }),
    0
  );

  // Respect boundaries at tab 0 and tab 4
  assert.equal(
    resolveSwipeCommit({
      deltaX: 120,
      velocityX: 0.9,
      currentIndex: 0,
      totalTabs: 5,
      viewportWidth: 390,
    }),
    0
  );
  assert.equal(
    resolveSwipeCommit({
      deltaX: -120,
      velocityX: -0.9,
      currentIndex: 4,
      totalTabs: 5,
      viewportWidth: 390,
    }),
    0
  );
});
