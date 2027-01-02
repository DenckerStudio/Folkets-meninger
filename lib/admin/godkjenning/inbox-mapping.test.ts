import assert from 'node:assert/strict';
import {
  GODKJENNING_QUEUE_FILTER_OPTIONS,
  godkjenningQueueTypeFilterParam,
  godkjenningTypeUsesEditorialQueue,
  godkjenningTypeUsesReviewPanel,
  mapGodkjenningTypeToEditorialQueue,
} from '@/lib/admin/godkjenning/inbox-mapping';

assert.equal(godkjenningTypeUsesEditorialQueue('blogginnlegg'), true);
assert.equal(godkjenningTypeUsesReviewPanel('sammendrag'), false);
assert.deepEqual(mapGodkjenningTypeToEditorialQueue('vurdering'), ['sammendrag', 'oversettelse']);
assert.equal(
  godkjenningQueueTypeFilterParam('blogg-redaksjon'),
  'blogginnlegg,om-folkets-meninger,debattutkast',
);
assert.equal(GODKJENNING_QUEUE_FILTER_OPTIONS.length, 8);
assert.equal(godkjenningQueueTypeFilterParam('blogginnlegg'), 'blogginnlegg');
assert.equal(GODKJENNING_QUEUE_FILTER_OPTIONS.find((option) => option.value === 'blogginnlegg')?.label, 'Blogginnlegg');
assert.equal(godkjenningQueueTypeFilterParam('publisering'), 'some-utkast,nyhetsbrev-utkast');

console.log('lib/admin/godkjenning/inbox-mapping.test.ts: ok');