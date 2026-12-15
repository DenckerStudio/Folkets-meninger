import assert from 'node:assert/strict';
import {
  rejectMediaOrUnknownKildetype,
  shouldSkipFinalizedStatus,
  validateQuoteInSource,
} from '@/lib/valgomat/party-positions/ingest-rules';
import { valgomatPartyPositionSourceWeight } from '@/lib/valgomat/party-positions/source-weight';

const media = rejectMediaOrUnknownKildetype('media');
assert.equal(media.ok, false);
if (!media.ok) {
  assert.equal(media.code, 'invalid_kildetype');
}

const okType = rejectMediaOrUnknownKildetype('program');
assert.equal(okType.ok, true);

const unknown = rejectMediaOrUnknownKildetype('avis');
assert.equal(unknown.ok, false);

const quoteOk = validateQuoteInSource({
  sitat: 'ja til mer satsing',
  kildetekst: 'Vi mener ja til mer satsing på helse.',
});
assert.equal(quoteOk.ok, true);

const quoteBad = validateQuoteInSource({
  sitat: 'nei takk',
  kildetekst: 'Vi mener ja til mer satsing på helse.',
});
assert.equal(quoteBad.ok, false);

assert.equal(shouldSkipFinalizedStatus('godkjent'), true);
assert.equal(shouldSkipFinalizedStatus('avvist'), true);
assert.equal(shouldSkipFinalizedStatus('utkast'), false);
assert.equal(shouldSkipFinalizedStatus(null), false);

assert.equal(valgomatPartyPositionSourceWeight('votering'), 1);
assert.equal(valgomatPartyPositionSourceWeight('innstilling_merknad'), 0.75);
assert.equal(valgomatPartyPositionSourceWeight('horingssvar'), 0.5);

console.log('lib/valgomat/party-positions/ingest-rules.test.ts ok');