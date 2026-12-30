import assert from 'node:assert/strict';
import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';
import {
  filterSomeDraftsForInbox,
  firstLineOfSomeDraftBody,
  groupSomeDraftsByChannel,
  someDraftDisplayStatus,
  visibleDraftsInGroup,
} from '@/lib/admin/publishing-studio/some-drafts-inbox';

function row(partial: Partial<SomeDraftRow> & Pick<SomeDraftRow, 'id' | 'channel'>): SomeDraftRow {
  return {
    workflowStatus: 'draft',
    bodyText: 'Linje én\nLinje to',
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
    qualityGate: {},
    updatedAt: '2026-12-30T10:00:00.000Z',
    createdAt: '2026-12-30T09:00:00.000Z',
    ...partial,
  };
}

const samples = [
  row({ id: '1', channel: 'x', bodyText: 'X-post om energi', relatedTitle: 'Energi' }),
  row({
    id: '2',
    channel: 'bluesky',
    workflowStatus: 'til_godkjenning',
    bodyText: 'Bluesky-variant',
  }),
  row({
    id: '3',
    channel: 'x',
    workflowStatus: 'scheduled',
    scheduledAt: '2027-01-02T08:00:00.000Z',
    bodyText: 'Planlagt innlegg',
  }),
  row({ id: '4', channel: 'x', bodyText: 'Tredje X', workflowStatus: 'avvist' }),
  row({ id: '5', channel: 'x', bodyText: 'Fjerde X' }),
];

assert.equal(firstLineOfSomeDraftBody(samples[0]), 'X-post om energi');
assert.equal(someDraftDisplayStatus(samples[2]), 'scheduled');

const byX = filterSomeDraftsForInbox(samples, '', 'x', 'alle');
assert.equal(byX.length, 4);

const pending = filterSomeDraftsForInbox(samples, '', 'alle', 'til_godkjenning');
assert.equal(pending.length, 1);
assert.equal(pending[0]?.id, '2');

const search = filterSomeDraftsForInbox(samples, 'energi', 'alle', 'alle');
assert.equal(search.length, 1);

const groups = groupSomeDraftsByChannel(samples);
assert.deepEqual(
  groups.map((g) => g.channel),
  ['x', 'bluesky'],
);
assert.equal(groups[0]?.drafts.length, 4);

const collapsed = visibleDraftsInGroup(groups[0]!.drafts, 2, 2);
assert.equal(collapsed.visible.length, 2);
assert.equal(collapsed.hiddenCount, 2);
assert.equal(collapsed.canShowFewer, false);

console.log('lib/admin/publishing-studio/some-drafts-inbox.test.ts: ok');