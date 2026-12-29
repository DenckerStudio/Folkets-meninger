import assert from 'node:assert/strict';
import {
  groupSomeDraftsIntoCaseSuggestions,
  someCaseSuggestionDisplayTitle,
  someCaseSuggestionIsEmpty,
} from '@/lib/admin/publishing-studio/case-suggestions';
import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';

function row(partial: Partial<SomeDraftRow>): SomeDraftRow {
  return {
    id: partial.id ?? '11111111-1111-4111-8111-111111111111',
    channel: 'x',
    workflowStatus: 'til_godkjenning',
    bodyText: '',
    linkUrl: null,
    hashtags: [],
    relatedKind: null,
    relatedId: null,
    relatedTitle: null,
    scheduledAt: null,
    postizDraftRef: null,
    generationFingerprint: null,
    autoSourceKind: null,
    internalFactReceipt: {},
    caseKey: null,
    threadParts: [],
    qualityGate: { ok: false, reasons: ['test'] },
    updatedAt: '2026-12-29T10:00:00.000Z',
    createdAt: '2026-12-29T10:00:00.000Z',
    ...partial,
  };
}

const empty = groupSomeDraftsIntoCaseSuggestions([
  row({ id: '376d40f5-551e-4050-bdc6-b0ccd7defffd', bodyText: '', threadParts: [] }),
]);
assert.equal(empty.length, 0);

const ready = groupSomeDraftsIntoCaseSuggestions([
  row({
    caseKey: 'sak:1',
    relatedTitle: 'Klar sak',
    bodyText: 'Del én med nok tekst til å være meningsfull.',
    threadParts: [
      { partIndex: 0, bodyText: 'Del én med nok tekst til å være meningsfull.' },
      { partIndex: 1, bodyText: 'Del to med mer innhold fra kilden.' },
    ],
    qualityGate: { ok: true, reasons: [] },
  }),
  row({
    caseKey: 'sak:2',
    relatedTitle: 'Sperret sak',
    bodyText: 'Del én med nok tekst til å være meningsfull.',
    threadParts: [{ partIndex: 0, bodyText: 'Del én med nok tekst til å være meningsfull.' }],
    qualityGate: { ok: false, reasons: ['Sperre'] },
    updatedAt: '2026-12-30T10:00:00.000Z',
  }),
]);
assert.equal(ready.length, 2);
assert.equal(ready[0]?.relatedTitle, 'Klar sak');
assert.equal(ready[0]?.qualityOk, true);

assert.equal(
  someCaseSuggestionDisplayTitle({
    caseKey: 'draft:376d40f5',
    relatedTitle: null,
    relatedKind: 'sak',
    relatedId: '200431',
    draftsByChannel: {},
    qualityOk: false,
    qualityReasons: [],
    threadPartsCount: 0,
    updatedAt: '',
  }),
  'Stortingssak 200431',
);

assert.equal(
  someCaseSuggestionIsEmpty({
    caseKey: 'draft:x',
    relatedTitle: null,
    relatedKind: null,
    relatedId: null,
    draftsByChannel: { x: row({ bodyText: '' }) },
    qualityOk: false,
    qualityReasons: [],
    threadPartsCount: 0,
    updatedAt: '',
  }),
  true,
);

console.log('lib/admin/publishing-studio/case-suggestions.test.ts: ok');