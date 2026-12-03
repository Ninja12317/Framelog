import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APP_VERSION,
  APP_VERSION_TAG,
  RELEASE_SLIDES,
  STORAGE_KEY,
  hasSeenReleaseVersion,
  shouldAutoShowWhatsNew,
} from '../constants/releaseNotes.ts';
import {
  CREATOR_TIERS,
  formatMinutesLabel,
  getCreatorTierDetails,
  resolveTierDefinition,
} from './creatorTier.ts';

test('release notes exports v2.0 config with 4 slides and localStorage key', () => {
  assert.equal(APP_VERSION, '2.0');
  assert.equal(APP_VERSION_TAG, 'v2.0');
  assert.equal(STORAGE_KEY, 'framelog_seen_version');
  assert.equal(RELEASE_SLIDES.length, 4);
  assert.deepEqual(
    RELEASE_SLIDES.map((s) => s.action),
    ['log', 'wallet', 'achievements', 'close']
  );
  for (const slide of RELEASE_SLIDES) {
    assert.ok(slide.title.length > 0);
    assert.ok(slide.subtitle.length > 0);
    assert.ok(slide.body.length > 0);
    assert.ok(slide.ctaLabel.length > 0);
  }
});

test('shouldAutoShowWhatsNew strictly gates on sign-in, overlays, and version bump', () => {
  assert.equal(hasSeenReleaseVersion(null), false);
  assert.equal(hasSeenReleaseVersion('1.0'), false);
  assert.equal(hasSeenReleaseVersion('2.0'), true);
  assert.equal(hasSeenReleaseVersion('2.0', '2.1'), false);

  assert.equal(
    shouldAutoShowWhatsNew({
      isSignedIn: false,
      isOverlayBlocked: false,
      storedVersion: null,
    }),
    false
  );
  assert.equal(
    shouldAutoShowWhatsNew({
      isSignedIn: true,
      isOverlayBlocked: true,
      storedVersion: null,
    }),
    false
  );
  assert.equal(
    shouldAutoShowWhatsNew({
      isSignedIn: true,
      isOverlayBlocked: false,
      storedVersion: null,
    }),
    true
  );
  assert.equal(
    shouldAutoShowWhatsNew({
      isSignedIn: true,
      isOverlayBlocked: false,
      storedVersion: '2.0',
    }),
    false
  );
  assert.equal(
    shouldAutoShowWhatsNew({
      isSignedIn: true,
      isOverlayBlocked: false,
      storedVersion: '2.0',
      currentVersion: '2.1',
    }),
    true
  );
});

test('creatorTier computes tier finish, aliases, and minutes needed to next tier', () => {
  assert.equal(CREATOR_TIERS.length, 5);

  const rookie = getCreatorTierDetails('Rookie Cutter', 12 * 60);
  assert.equal(rookie.current.finish, 'early');
  assert.equal(rookie.next?.name, 'Rising Creator');
  assert.equal(rookie.currentMinutes, 12);
  assert.equal(rookie.minutesToNextTier, 18);
  assert.equal(rookie.progressPercent, 40);
  assert.equal(rookie.isMaxTier, false);

  const rising = getCreatorTierDetails('Rising Creator', 75 * 60);
  assert.equal(rising.current.finish, 'early');
  assert.equal(rising.next?.name, 'Episodic Pro');
  assert.equal(rising.minutesToNextTier, 45);
  assert.equal(rising.progressPercent, 50);

  const studioProAlias = resolveTierDefinition('Studio Pro');
  assert.equal(studioProAlias.name, 'Episodic Pro');
  assert.equal(studioProAlias.finish, 'mid');

  const episodic = getCreatorTierDetails('Episodic Pro', 180 * 60);
  assert.equal(episodic.current.finish, 'mid');
  assert.equal(episodic.next?.name, 'Master Producer');
  assert.equal(episodic.minutesToNextTier, 120);

  const master = getCreatorTierDetails('Master Producer', 450 * 60);
  assert.equal(master.current.finish, 'top');
  assert.equal(master.next?.name, 'Studio Legend');
  assert.equal(master.minutesToNextTier, 150);

  const legend = getCreatorTierDetails('Studio Legend', 720 * 60);
  assert.equal(legend.current.finish, 'top');
  assert.equal(legend.next, null);
  assert.equal(legend.minutesToNextTier, 0);
  assert.equal(legend.progressPercent, 100);
  assert.equal(legend.isMaxTier, true);

  // Handles invalid / negative seconds gracefully
  const negative = getCreatorTierDetails('Unknown Tier', -400);
  assert.equal(negative.current.name, 'Rookie Cutter');
  assert.equal(negative.currentMinutes, 0);
  assert.equal(negative.minutesToNextTier, 30);

  assert.equal(formatMinutesLabel(45), '45m');
  assert.equal(formatMinutesLabel(120), '2h');
  assert.equal(formatMinutesLabel(135), '2h 15m');
});
