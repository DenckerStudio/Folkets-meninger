import assert from 'node:assert/strict';
import type { SomeCaseSuggestion } from '@/lib/admin/publishing-studio/case-suggestions';
import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';
import {
  expandStoredTrialPicksForDisplay,
  formatTrialPickScoreLabel,
  parseTrialPickReasonForCase,
  readableTitleForPublishJobCaseKey,
  splitStoredTrialPickCaseKeys,
} from '@/lib/admin/publishing-studio/trial-picks-display';

function draft(partial: Partial<SomeDraftRow> & { id: string }): SomeDraftRow {
  return {
    channel: 'x',
    workflowStatus: 'til_godkjenning',
    bodyText: 'Lang nok tekst til å telle som innhold.',
    linkUrl: null,
    hashtags: [],
    relatedKind: 'sak',
    relatedId: '200431',
    relatedTitle: 'Fossilreklame',
    scheduledAt: null,
    postizDraftRef: null,
    generationFingerprint: 'sak:200431:soon:2027-01-07:x',
    autoSourceKind: 'stortinget_activity',
    internalFactReceipt: {},
    caseKey: 'stortinget_activity:abc',
    threadParts: [{ partIndex: 0, bodyText: 'Lang nok tekst til å telle som innhold.' }],
    qualityGate: { ok: true, reasons: [] },
    updatedAt: '2026-12-29T10:00:00.000Z',
    createdAt: '2026-12-29T10:00:00.000Z',
    ...partial,
  };
}

const suggestions: SomeCaseSuggestion[] = [
  {
    caseKey: 'sak:200431',
    relatedTitle: 'Fossilreklame',
    relatedKind: 'sak',
    relatedId: '200431',
    draftsByChannel: {
      x: draft({ id: '22222222-2222-4222-8222-222222222222', channel: 'x' }),
      bluesky: draft({
        id: '11111111-1111-4111-8111-111111111111',
        channel: 'bluesky',
      }),
    },
    qualityOk: true,
    qualityReasons: [],
    threadPartsCount: 1,
    updatedAt: '2026-12-29T10:00:00.000Z',
  },
  {
    caseKey: 'sak:200432',
    relatedTitle: 'Pensjonsalder',
    relatedKind: 'sak',
    relatedId: '200432',
    draftsByChannel: {
      x: draft({
        id: '33333333-3333-4333-8333-333333333333',
        channel: 'x',
        relatedId: '200432',
        relatedTitle: 'Pensjonsalder',
        caseKey: 'sak:200432',
      }),
    },
    qualityOk: true,
    qualityReasons: [],
    threadPartsCount: 1,
    updatedAt: '2026-12-29T09:00:00.000Z',
  },
];

const storedRow = {
  pick_date: '2026-12-29',
  case_key: 'stortinget_activity:abc,sak:200432,sak:999999',
  draft_ids: [
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '33333333-3333-4333-8333-333333333333',
  ],
  channels: ['x', 'bluesky'],
  reason:
    'stortinget_activity:abc: Aktuell debatt om fossilreklame.\nsak:200432: Behandling nærmer seg.\nsak:999999: Finnes ikke i utkast.',
  score: { selectedCount: 3 },
};

assert.deepEqual(splitStoredTrialPickCaseKeys(storedRow.case_key), [
  'stortinget_activity:abc',
  'sak:200432',
  'sak:999999',
]);

assert.equal(
  parseTrialPickReasonForCase(storedRow.reason, 'sak:200432'),
  'Behandling nærmer seg.',
);

assert.equal(formatTrialPickScoreLabel({ selectedCount: 3 }), '3 valgte saker');
assert.equal(formatTrialPickScoreLabel('[object Object]'), null);

const expanded = expandStoredTrialPicksForDisplay([storedRow], suggestions);
assert.equal(expanded.length, 3);

assert.equal(expanded[0]?.title, 'Fossilreklame');
assert.equal(expanded[0]?.reasonText, 'Aktuell debatt om fossilreklame.');
assert.ok(expanded[0]?.suggestion);
assert.deepEqual(expanded[0]?.channels.sort(), ['bluesky', 'x']);

assert.equal(expanded[1]?.title, 'Pensjonsalder');
assert.equal(expanded[1]?.reasonText, 'Behandling nærmer seg.');

assert.equal(expanded[2]?.title, 'Stortingssak 999999');
assert.equal(expanded[2]?.reasonText, 'Finnes ikke i utkast.');
assert.equal(expanded[2]?.suggestion, undefined);

assert.equal(expanded[0]?.selectedCountLabel, '3 valgte saker');
assert.equal(expanded[1]?.selectedCountLabel, null);

assert.equal(
  readableTitleForPublishJobCaseKey('sak:200431', suggestions),
  'Fossilreklame',
);
assert.equal(
  readableTitleForPublishJobCaseKey('stortinget_activity:abc', suggestions),
  'Fossilreklame',
);

const skippedDay = expandStoredTrialPicksForDisplay(
  [
    {
      pick_date: '2026-12-28',
      case_key: null,
      draft_ids: [],
      channels: [],
      reason: 'Lokal AI er ikke tilgjengelig — ingen automatisk prøveutvalg.',
      score: { selectedCount: 0 },
    },
  ],
  suggestions,
);
assert.equal(skippedDay.length, 1);
assert.equal(skippedDay[0]?.title, 'Ingen utvalg');

console.log('lib/admin/publishing-studio/trial-picks-display.test.ts: ok');