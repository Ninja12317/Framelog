import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AI_ASSIST_STORAGE_KEY,
  INSIGHTS_COACH_CACHE_KEY,
  INSIGHTS_COACH_TTL_MS,
  formatCacheAgeLabel,
  normalizeSubqLogToParsedResult,
  normalizeSubqMultiLogToParsedResults,
  prepareAssistantMessagesForPayload,
  readAiAssistEnabled,
  readCachedInsightsCoach,
  writeAiAssistEnabled,
  writeCachedInsightsCoach,
  type AssistantChatMessage,
} from './subqClient';

function installMockLocalStorage() {
  const store = new Map<string, string>();
  const mockWindow = {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, val: string) => {
        store.set(key, String(val));
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    },
    dispatchEvent: () => true,
  };
  (globalThis as unknown as { window: typeof mockWindow }).window = mockWindow;
  return store;
}

test('readAiAssistEnabled defaults to true and persists toggle changes', () => {
  const store = installMockLocalStorage();
  assert.equal(readAiAssistEnabled(), true);

  writeAiAssistEnabled(false);
  assert.equal(store.get(AI_ASSIST_STORAGE_KEY), 'false');
  assert.equal(readAiAssistEnabled(), false);

  writeAiAssistEnabled(true);
  assert.equal(store.get(AI_ASSIST_STORAGE_KEY), 'true');
  assert.equal(readAiAssistEnabled(), true);
});

test('normalizeSubqLogToParsedResult clamps durations, carries >=60 seconds, and validates dates', () => {
  const parsed = normalizeSubqLogToParsedResult({
    date: '2026-12-06',
    brand: 'KukuFM',
    show: 'Rahasya Nagar',
    episodes: [
      { episodeNo: 'Ep 14', minutes: 2, seconds: 75 },
      { episodeNo: ' ', minutes: 0, seconds: 0 },
    ],
    creations: '3 scenes',
    corrections: '1',
    extraCorrections: '',
    description: 'Clean Hinglish parse',
  });

  assert.equal(parsed.date, '2026-12-06');
  assert.equal(parsed.dateExplicit, true);
  assert.equal(parsed.brand, 'KukuFM');
  assert.equal(parsed.show, 'Rahasya Nagar');
  assert.equal(parsed.episodes.length, 1);
  assert.deepEqual(parsed.episodes[0], {
    episodeNo: 'Ep 14',
    durationMin: 3,
    durationSec: 15,
  });
  assert.equal(parsed.creations, '3 scenes');
  assert.equal(parsed.corrections, '1');
  assert.equal(parsed.extraCorrections, undefined);
  assert.equal(parsed.hasAnyMatch, true);

  const invalidDate = normalizeSubqLogToParsedResult({
    date: 'yesterday',
    episodes: [],
  });
  assert.equal(invalidDate.date, undefined);
  assert.equal(invalidDate.dateExplicit, false);
  assert.equal(invalidDate.hasAnyMatch, false);
});

test('normalizeSubqMultiLogToParsedResults normalizes multi-date arrays, numeric counts, and legacy single objects', () => {
  const multi = normalizeSubqMultiLogToParsedResults({
    entries: [
      {
        date: '2026-12-02',
        brand: 'KukuFM',
        show: 'Rahasya Nagar',
        episodes: [{ episodeNo: 'Ep 1', minutes: 1, seconds: 35 }],
        creations: 1,
        corrections: 0,
        extraCorrections: 0,
      },
      {
        date: '2026-12-04',
        show: 'Night Signal',
        episodes: [
          { episodeNo: 'Ep 4', minutes: 1, seconds: 40 },
          { episodeNo: 'Ep 5', minutes: 0, seconds: 45 },
        ],
        creations: 2,
        corrections: 1,
      },
      {
        date: '2026-12-06',
        episodes: [],
      },
    ],
  });

  assert.equal(multi.length, 2);
  assert.equal(multi[0]?.date, '2026-12-02');
  assert.equal(multi[0]?.creations, '1');
  assert.equal(multi[0]?.corrections, undefined);
  assert.equal(multi[0]?.extraCorrections, undefined);
  assert.equal(multi[1]?.date, '2026-12-04');
  assert.equal(multi[1]?.episodes.length, 2);
  assert.equal(multi[1]?.corrections, '1');

  const legacy = normalizeSubqMultiLogToParsedResults({
    date: '2026-12-08',
    brand: 'Story TV',
    show: 'Mahabharat AI',
    episodes: [{ episodeNo: 'Ep 9', minutes: 2, seconds: 10 }],
  });
  assert.equal(legacy.length, 1);
  assert.equal(legacy[0]?.date, '2026-12-08');
  assert.equal(legacy[0]?.show, 'Mahabharat AI');
});

test('Insights Coach cache respects userKey and 24-hour TTL', () => {
  const store = installMockLocalStorage();
  const baseTime = 1_700_000_000_000;

  writeCachedInsightsCoach(
    'user_1',
    {
      headline: 'Strong weekly pace with moderate rework',
      insights: [
        { tag: 'PACE', title: 'On track for 30h goal', action: 'Maintain 55m/day through Friday.' },
        { tag: 'REWORK', title: 'Watch KukuFM revisions', action: 'Double-check lip-sync before upload.' },
        { tag: 'MILESTONE', title: 'Close to 60m club', action: 'Log 12m more this week.' },
        { tag: 'EXTRA', title: 'Ignored 4th card', action: 'Should be clamped.' },
      ],
    },
    baseTime
  );

  assert.ok(store.has(INSIGHTS_COACH_CACHE_KEY));
  const hit = readCachedInsightsCoach('user_1', baseTime + 3 * 60 * 60 * 1000);
  assert.ok(hit);
  assert.equal(hit?.insights.length, 3);
  assert.equal(readCachedInsightsCoach('user_2', baseTime + 1000), null);
  assert.equal(readCachedInsightsCoach('user_1', baseTime + INSIGHTS_COACH_TTL_MS + 1), null);

  assert.equal(formatCacheAgeLabel(baseTime, baseTime + 20 * 60 * 1000), 'Updated just now');
  assert.equal(formatCacheAgeLabel(baseTime, baseTime + 5 * 60 * 60 * 1000), 'Updated 5h ago');
});

test('prepareAssistantMessagesForPayload caps to 10 turns, filters errors, and strips older turn images', () => {
  const messages: AssistantChatMessage[] = Array.from({ length: 12 }, (_, i) => ({
    id: `m-${i}`,
    role: i % 2 === 0 ? 'user' : 'assistant',
    text: `Turn ${i}`,
    imageDataUri: i % 2 === 0 ? `data:image/jpeg;base64,AAA${i}` : undefined,
    createdAt: 1000 + i,
  }));

  messages.splice(5, 0, {
    id: 'err-1',
    role: 'assistant',
    text: 'Network error',
    createdAt: 1005,
    isError: true,
  });

  // Ensure last message is a user message with an image
  messages.push({
    id: 'm-final',
    role: 'user',
    text: 'Check this latest screenshot',
    imageDataUri: 'data:image/jpeg;base64,LATEST',
    createdAt: 2000,
  });

  const payload = prepareAssistantMessagesForPayload(messages, 10);
  assert.equal(payload.length, 10);
  assert.equal(payload.some((m) => m.text === 'Network error'), false);

  for (let i = 0; i < payload.length - 1; i += 1) {
    assert.equal(payload[i].imageDataUri, undefined);
  }
  assert.equal(payload[payload.length - 1].imageDataUri, 'data:image/jpeg;base64,LATEST');
});
