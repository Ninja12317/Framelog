import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatReminderTime12h,
  isValidReminderTime,
  resolveInitialTabFromSearch,
  shouldFireDailyReminder,
  type ReminderStateRecord,
} from './reminderLogic';

test('isValidReminderTime validates 24-hour HH:MM strings', () => {
  assert.equal(isValidReminderTime('18:00'), true);
  assert.equal(isValidReminderTime('00:00'), true);
  assert.equal(isValidReminderTime('23:59'), true);
  assert.equal(isValidReminderTime('24:00'), false);
  assert.equal(isValidReminderTime('18:60'), false);
  assert.equal(isValidReminderTime('6:00'), false);
});

test('formatReminderTime12h converts 24h time to crisp 12h labels', () => {
  assert.equal(formatReminderTime12h('18:00'), '6:00 PM');
  assert.equal(formatReminderTime12h('00:30'), '12:30 AM');
  assert.equal(formatReminderTime12h('12:05'), '12:05 PM');
  assert.equal(formatReminderTime12h('09:15'), '9:15 AM');
});

test('shouldFireDailyReminder fires only when enabled, past target time, unlogged today, and not already notified today', () => {
  const sixOhOnePm = new Date(2026, 11, 1, 18, 1, 0); // Dec 1, 2026 18:01
  const fiveFiftyNinePm = new Date(2026, 11, 1, 17, 59, 0);

  const base: ReminderStateRecord = {
    enabled: true,
    time: '18:00',
    lastLoggedDate: '2026-11-30',
    lastNotifiedDate: '2026-11-30',
    currentStreak: 4,
  };

  assert.equal(shouldFireDailyReminder(base, sixOhOnePm), true);
  assert.equal(shouldFireDailyReminder(base, fiveFiftyNinePm), false);
  assert.equal(shouldFireDailyReminder({ ...base, enabled: false }, sixOhOnePm), false);
  assert.equal(shouldFireDailyReminder({ ...base, lastLoggedDate: '2026-12-01' }, sixOhOnePm), false);
  assert.equal(shouldFireDailyReminder({ ...base, lastNotifiedDate: '2026-12-01' }, sixOhOnePm), false);
});

test('resolveInitialTabFromSearch maps ?tab=log and ignores invalid values', () => {
  assert.equal(resolveInitialTabFromSearch('?tab=log'), 'log');
  assert.equal(resolveInitialTabFromSearch('?tab=insights&autostart=1'), 'insights');
  assert.equal(resolveInitialTabFromSearch('?tab=teams'), 'teams');
  assert.equal(resolveInitialTabFromSearch('?tab=unknown'), 'dashboard');
  assert.equal(resolveInitialTabFromSearch(''), 'dashboard');
});
