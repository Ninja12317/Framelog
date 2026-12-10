import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractAssistantReplyAndEntries,
  normalizeMultiLogOutput,
} from './subq-ai';

test('normalizeMultiLogOutput preserves distinct dates, same-day shows, and resolves known brand casing', () => {
  const result = normalizeMultiLogOutput(
    {
      entries: [
        {
          date: '2026-12-02',
          brand: 'kukufm',
          show: 'Show Alpha',
          episodes: [{ episodeNo: 'Ep 1', minutes: 1, seconds: 95 }],
          creations: 1,
          corrections: 0,
          extraCorrections: 0,
        },
        {
          date: '2026-12-04',
          brand: 'Story TV',
          show: 'Show Beta',
          episodes: [{ episodeNo: 'Ep 2', minutes: 3, seconds: 8 }],
          creations: 1,
          corrections: 1,
        },
        {
          date: '2026-12-04',
          brand: 'Pocket FM',
          show: 'Show Gamma',
          episodes: [{ episodeNo: 'Ep 1', minutes: 0, seconds: 50 }],
          creations: 1,
        },
        {
          date: '2026-12-06',
          episodes: [],
        },
      ],
    },
    ['KukuFM', 'Story TV', 'Pocket FM'],
    '2026-12-10'
  );

  assert.equal(result.entries.length, 3);
  assert.equal(result.entries[0]?.brand, 'KukuFM');
  assert.deepEqual(result.entries[0]?.episodes, [{ episodeNo: 'Ep 1', minutes: 2, seconds: 35 }]);
  assert.equal(result.entries[1]?.date, '2026-12-04');
  assert.equal(result.entries[2]?.date, '2026-12-04');
  assert.equal(result.entries[2]?.show, 'Show Gamma');
});

test('extractAssistantReplyAndEntries strips delimited JSON block and returns clean parsedEntries', () => {
  const rawReply = `Date: 2026-12-02
Brand: KukuFM
Show: Show Alpha
Ep 1 - 01:35
Creations: 1 | Corrections: 0 | Extra Corrections: 0

Date: 2026-12-04
Brand: Story TV
Show: Show Beta
Ep 2 - 03:08
Creations: 1 | Corrections: 0 | Extra Corrections: 0

<<<FRAMELOG_ENTRIES_JSON>>>
{"entries":[{"date":"2026-12-02","brand":"kukufm","show":"Show Alpha","episodes":[{"episodeNo":"Ep 1","minutes":1,"seconds":35}],"creations":1,"corrections":0,"extraCorrections":0},{"date":"2026-12-04","brand":"Story TV","show":"Show Beta","episodes":[{"episodeNo":"Ep 2","minutes":3,"seconds":8}],"creations":1,"corrections":0,"extraCorrections":0}]}
<<<END_FRAMELOG_ENTRIES_JSON>>>`;

  const extracted = extractAssistantReplyAndEntries(
    rawReply,
    ['KukuFM', 'Story TV'],
    '2026-12-10'
  );

  assert.equal(extracted.reply.includes('<<<FRAMELOG_ENTRIES_JSON>>>'), false);
  assert.equal(extracted.reply.includes('Date: 2026-12-02'), true);
  assert.equal(extracted.parsedEntries?.length, 2);
  assert.equal(extracted.parsedEntries?.[0]?.brand, 'KukuFM');
  assert.equal(extracted.parsedEntries?.[1]?.date, '2026-12-04');
});

test('extractAssistantReplyAndEntries falls back cleanly if JSON block is malformed', () => {
  const malformed = `Here is your summary.\n<<<FRAMELOG_ENTRIES_JSON>>>\n{not valid json\n<<<END_FRAMELOG_ENTRIES_JSON>>>`;
  const extracted = extractAssistantReplyAndEntries(malformed, [], '2026-12-10');
  assert.equal(extracted.reply, 'Here is your summary.');
  assert.equal(extracted.parsedEntries, undefined);
});
