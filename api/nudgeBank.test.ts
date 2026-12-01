import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildUpdatedLastSentSlots,
  evaluateDuePushesForUser,
  getIstClockSnapshot,
  isWithinScheduleWindow,
  NUDGE_BANK,
  pickNudgeForSlot,
  type NudgeSlotId,
} from './nudgeBank';

test('nudge bank has 40+ unique witty variations and at least 8 per slot', () => {
  const slots = Object.keys(NUDGE_BANK) as NudgeSlotId[];
  assert.equal(slots.length, 6);

  let total = 0;
  const allTitles = new Set<string>();

  for (const slot of slots) {
    const items = NUDGE_BANK[slot];
    assert.ok(items.length >= 8, `Expected >= 8 variations in ${slot}, got ${items.length}`);
    for (const item of items) {
      assert.ok(item.title.trim().length > 0);
      assert.ok(item.body.trim().length > 0);
      assert.ok(item.url.startsWith('/'));
      assert.equal(allTitles.has(item.title), false, `Duplicate title: ${item.title}`);
      allTitles.add(item.title);
      total += 1;
    }
  }

  assert.ok(total >= 48, `Expected >= 48 total nudges, got ${total}`);
});

test('pickNudgeForSlot rotates cleanly and never repeats consecutive days for the same user', () => {
  const slots = Object.keys(NUDGE_BANK) as NudgeSlotId[];
  const uid = 'creator_nihal_001';

  for (const slot of slots) {
    for (let day = 1; day <= 30; day += 1) {
      const todayNudge = pickNudgeForSlot(slot, day, uid);
      const tomorrowNudge = pickNudgeForSlot(slot, day + 1, uid);
      assert.notEqual(
        todayNudge.title,
        tomorrowNudge.title,
        `Repeated nudge on consecutive days for ${slot}`
      );
    }
  }
});

test('getIstClockSnapshot converts UTC timestamps accurately to Asia/Kolkata (+05:30)', () => {
  // 2026-12-01T05:00:00Z -> 2026-12-01 10:30 IST
  const morningUtc = new Date('2026-12-01T05:00:00.000Z');
  const snap = getIstClockSnapshot(morningUtc);
  assert.equal(snap.todayIST, '2026-12-01');
  assert.equal(snap.hourIST, 10);
  assert.equal(snap.minuteIST, 30);
  assert.equal(snap.totalMinutesIST, 630);
  assert.equal(snap.timeLabelIST, '10:30 IST');

  // 2026-12-01T19:00:00Z -> 2026-12-02 00:30 IST (date rollover)
  const rolloverUtc = new Date('2026-12-01T19:00:00.000Z');
  const rolloverSnap = getIstClockSnapshot(rolloverUtc);
  assert.equal(rolloverSnap.todayIST, '2026-12-02');
  assert.equal(rolloverSnap.hourIST, 0);
  assert.equal(rolloverSnap.minuteIST, 30);
});

test('isWithinScheduleWindow matches 30-minute window cleanly without firing early', () => {
  assert.equal(isWithinScheduleWindow(10 * 60 + 29, 10 * 60 + 30, 30), false);
  assert.equal(isWithinScheduleWindow(10 * 60 + 30, 10 * 60 + 30, 30), true);
  assert.equal(isWithinScheduleWindow(10 * 60 + 59, 10 * 60 + 30, 30), true);
  assert.equal(isWithinScheduleWindow(11 * 60 + 0, 10 * 60 + 30, 30), false);
  // Midnight rollover check
  assert.equal(isWithinScheduleWindow(10, 23 * 60 + 50, 30), true);
});

test('evaluateDuePushesForUser fires streak reminder ONLY when unlogged and avoids duplicates', () => {
  // 18:10 IST = 12:40 UTC
  const eveningClock = getIstClockSnapshot(new Date('2026-12-01T12:40:00.000Z'));

  // Unlogged at 6:10 PM IST -> streak fires, 18:00 bonus hype does NOT fire
  const unloggedJobs = evaluateDuePushesForUser(
    {
      uid: 'u1',
      reminderEnabled: true,
      reminderTime: '18:00',
      funNudgesEnabled: true,
      funNudgeCount: 5,
      hasLoggedToday: false,
      sentSlotsToday: [],
    },
    eveningClock
  );
  assert.equal(unloggedJobs.length, 1);
  assert.equal(unloggedJobs[0].slotId, 'slot_3_evening_streak');

  // Already sent today -> 0 jobs
  const duplicateJobs = evaluateDuePushesForUser(
    {
      uid: 'u1',
      reminderEnabled: true,
      reminderTime: '18:00',
      funNudgesEnabled: true,
      funNudgeCount: 5,
      hasLoggedToday: false,
      sentSlotsToday: ['slot_3_evening_streak'],
    },
    eveningClock
  );
  assert.equal(duplicateJobs.length, 0);

  // Already logged today + 5x/day -> streak does NOT fire, bonus 6 PM hype fires instead
  const loggedFiveJobs = evaluateDuePushesForUser(
    {
      uid: 'u1',
      reminderEnabled: true,
      reminderTime: '18:00',
      funNudgesEnabled: true,
      funNudgeCount: 5,
      hasLoggedToday: true,
      sentSlotsToday: [],
    },
    eveningClock
  );
  assert.equal(loggedFiveJobs.length, 1);
  assert.equal(loggedFiveJobs[0].slotId, 'slot_3_evening_logged');

  // Already logged today + 4x/day -> neither fires at 6 PM
  const loggedFourJobs = evaluateDuePushesForUser(
    {
      uid: 'u1',
      reminderEnabled: true,
      reminderTime: '18:00',
      funNudgesEnabled: true,
      funNudgeCount: 4,
      hasLoggedToday: true,
      sentSlotsToday: [],
    },
    eveningClock
  );
  assert.equal(loggedFourJobs.length, 0);
});

test('buildUpdatedLastSentSlots merges today slots and prunes entries older than 7 days', () => {
  const updated = buildUpdatedLastSentSlots(
    {
      '2026-11-10': ['slot_1_morning'], // stale > 7 days
      '2026-11-30': ['slot_5_late_night'], // recent
      '2026-12-01': ['slot_1_morning'], // today
    },
    '2026-12-01',
    ['slot_2_afternoon', 'slot_1_morning']
  );

  assert.equal('2026-11-10' in updated, false);
  assert.deepEqual(updated['2026-11-30'], ['slot_5_late_night']);
  assert.deepEqual(updated['2026-12-01'], ['slot_1_morning', 'slot_2_afternoon']);
});
