import assert from 'node:assert/strict';
import {
  godkjenningTypeUsesEditorialQueue,
  godkjenningTypeUsesReviewPanel,
  mapGodkjenningTypeToEditorialQueue,
} from '@/lib/admin/godkjenning/inbox-mapping';

assert.equal(godkjenningTypeUsesEditorialQueue('blogginnlegg'), true);
assert.equal(godkjenningTypeUsesReviewPanel('sammendrag'), true);
assert.deepEqual(mapGodkjenningTypeToEditorialQueue('debattutkast'), ['debattutkast']);

console.log('lib/admin/godkjenning/inbox-mapping.test.ts: ok');