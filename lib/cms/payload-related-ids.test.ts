import assert from 'node:assert/strict';
import {
  buildPayloadRelatedIdRows,
  decodePayloadRelatedEntityId,
  decodePayloadRelatedEntityIds,
  encodePayloadRelatedRowId,
  payloadPostReferencesEntity,
  payloadRelatedRowIdMatchesEntity,
  payloadWhereRelatedEntityId,
} from '@/lib/cms/payload-related-ids';

const sakId = '103102';

assert.notEqual(
  encodePayloadRelatedRowId('post-a', sakId),
  encodePayloadRelatedRowId('post-b', sakId),
);

assert.equal(decodePayloadRelatedEntityId(sakId), sakId);
assert.equal(decodePayloadRelatedEntityId(`min-slug::${sakId}`), sakId);
assert.equal(decodePayloadRelatedEntityId(`slug-med::tegn::${sakId}`), sakId);

const rows = buildPayloadRelatedIdRows('utkast-1', [sakId, '200365']);
assert.equal(rows.length, 2);
assert.equal(rows[0]?.id, `utkast-1::${sakId}`);

assert.deepEqual(decodePayloadRelatedEntityIds([{ id: sakId }, { id: `annet::${sakId}` }]), [
  sakId,
  sakId,
]);

assert.equal(payloadRelatedRowIdMatchesEntity(sakId, sakId), true);
assert.equal(payloadRelatedRowIdMatchesEntity(`foo::${sakId}`, sakId), true);
assert.equal(payloadRelatedRowIdMatchesEntity('foo::999', sakId), false);

const legacyPost = [{ id: sakId }];
const encodedPost = [{ id: `blogg-a::${sakId}` }];
const otherPost = [{ id: `blogg-b::${sakId}` }];
assert.equal(payloadPostReferencesEntity(legacyPost, sakId), true);
assert.equal(payloadPostReferencesEntity(encodedPost, sakId), true);
assert.equal(payloadPostReferencesEntity(otherPost, '999'), false);

const where = payloadWhereRelatedEntityId('relatedSakIds', sakId);
assert.equal(where['where[or][0][relatedSakIds.id][equals]'], sakId);
assert.equal(where['where[or][1][relatedSakIds.id][contains]'], `::${sakId}`);

console.log('lib/cms/payload-related-ids.test.ts ok');