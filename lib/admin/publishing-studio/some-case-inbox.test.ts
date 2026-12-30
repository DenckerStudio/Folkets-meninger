import assert from 'node:assert/strict';
import {
  buildSomeCaseInboxRows,
  classifySomeDraftSuperficial,
  buildCanonicalDraftIdByCaseChannel,
  superficialDraftIdsToArchive,
  visibleCaseRowSlice,
} from '@/lib/admin/publishing-studio/some-case-inbox';
import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';

function row(partial: Partial<SomeDraftRow>): SomeDraftRow {
  return {
    id: partial.id ?? '11111111-1111-4111-8111-111111111111',
    channel: 'x',
    workflowStatus: 'draft',
    bodyText: 'Meningsfull tekst med nok innhold til sperrer.',
    linkUrl: null,
    hashtags: [],
    relatedKind: 'sak',
    relatedId: '1',
    relatedTitle: 'Test',
    scheduledAt: null,
    postizDraftRef: null,
    generationFingerprint: null,
    autoSourceKind: null,
    internalFactReceipt: {},
    caseKey: 'sak:1',
    threadParts: [
      { partIndex: 0, bodyText: 'Meningsfull tekst med nok innhold til sperrer.' },
      { partIndex: 1, bodyText: 'Del to med mer.' },
    ],
    qualityGate: { ok: true, reasons: [] },
    updatedAt: '2026-12-29T10:00:00.000Z',
    createdAt: '2026-12-29T10:00:00.000Z',
    ...partial,
  };
}

const canonical = buildCanonicalDraftIdByCaseChannel([
  row({ id: 'a', updatedAt: '2026-12-30T10:00:00.000Z' }),
  row({ id: 'b', updatedAt: '2026-12-28T10:00:00.000Z' }),
]);
assert.equal(canonical.get('sak:1::x'), 'a');

const dup = classifySomeDraftSuperficial(
  row({ id: 'b', updatedAt: '2026-12-28T10:00:00.000Z' }),
  canonical,
);
assert.equal(dup.superficial, true);
assert.equal(dup.reason, 'duplicate');

const empty = classifySomeDraftSuperficial(
  row({ id: 'c', bodyText: '', threadParts: [] }),
  canonical,
);
assert.equal(empty.superficial, true);
assert.equal(empty.reason, 'empty');

const { rows, superficialCount } = buildSomeCaseInboxRows(
  [
    row({ id: 'a' }),
    row({ id: 'b', updatedAt: '2026-12-28T10:00:00.000Z' }),
    row({ id: 'c', caseKey: 'sak:2', relatedId: '2', bodyText: '', threadParts: [] }),
  ],
  false,
);
assert.equal(rows.length, 1);
assert.ok(superficialCount >= 2);

const slice = visibleCaseRowSlice(
  rows.concat(
    buildSomeCaseInboxRows(
      [
        row({ id: 'd', caseKey: 'sak:3', relatedId: '3' }),
        row({ id: 'e', caseKey: 'sak:4', relatedId: '4' }),
        row({ id: 'f', caseKey: 'sak:5', relatedId: '5' }),
        row({ id: 'g', caseKey: 'sak:6', relatedId: '6' }),
      ],
      false,
    ).rows,
  ),
  5,
);
assert.equal(slice.visible.length, 5);
assert.ok(slice.hiddenCount >= 0);

const archiveIds = superficialDraftIdsToArchive(
  [row({ id: 'b' }), row({ id: 'a', workflowStatus: 'avvist' })],
  new Map([['b', { superficial: true, reason: 'duplicate' }]]),
);
assert.deepEqual(archiveIds, ['b']);

const klimaPrimary = row({
  id: 'klima-primary',
  caseKey: 'sak:klima-2026',
  relatedId: 'klima-2026',
  relatedTitle: 'Klima og transport',
  channel: 'bluesky',
  updatedAt: '2026-12-30T12:00:00.000Z',
  qualityGate: { ok: true, reasons: [] },
});
const klimaBlockedNewer = row({
  id: 'klima-blocked',
  caseKey: 'sak:klima-2026',
  relatedId: 'klima-2026',
  relatedTitle: 'Klima og transport',
  channel: 'bluesky',
  updatedAt: '2026-12-31T12:00:00.000Z',
  qualityGate: { ok: false, reasons: ['Tråden må ha minst to deler'] },
  bodyText: 'bare én del',
  threadParts: [{ partIndex: 0, bodyText: 'bare én del' }],
});
const klimaCanon = buildCanonicalDraftIdByCaseChannel([klimaPrimary, klimaBlockedNewer]);
assert.equal(klimaCanon.get('sak:klima-2026::bluesky'), 'klima-primary');

const legacyUnknownGate = classifySomeDraftSuperficial(
  row({ id: 'legacy', caseKey: 'sak:legacy', relatedId: 'legacy', qualityGate: {} }),
  buildCanonicalDraftIdByCaseChannel([
    row({ id: 'legacy', caseKey: 'sak:legacy', relatedId: 'legacy', qualityGate: {} }),
  ]),
);
assert.equal(legacyUnknownGate.superficial, false);

const klimaRows = buildSomeCaseInboxRows([klimaPrimary, klimaBlockedNewer], false);
assert.equal(klimaRows.rows.length, 1);
assert.equal(klimaRows.rows[0]?.draftsByChannel.bluesky?.id, 'klima-primary');

const withRejected = buildSomeCaseInboxRows(
  [
    row({ id: 'active', caseKey: 'sak:10', relatedId: '10' }),
    row({
      id: 'rej',
      caseKey: 'sak:rej-only',
      relatedId: 'rej',
      workflowStatus: 'avvist',
    }),
  ],
  false,
  'alle',
);
assert.equal(withRejected.rows.length, 1);
assert.ok(!withRejected.rows.some((r) => r.caseKey === 'sak:rej-only'));

const avvistView = buildSomeCaseInboxRows(
  [
    row({ id: 'active' }),
    row({
      id: 'rej',
      caseKey: 'sak:rej-only',
      relatedId: 'rej',
      workflowStatus: 'avvist',
    }),
  ],
  false,
  'avvist',
);
assert.equal(avvistView.rows.length, 1);
assert.equal(avvistView.rows[0]?.caseKey, 'sak:rej-only');

console.log('lib/admin/publishing-studio/some-case-inbox.test.ts: ok');