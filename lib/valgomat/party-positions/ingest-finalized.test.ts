import assert from 'node:assert/strict';
import { shouldSkipFinalizedStatus } from '@/lib/valgomat/party-positions/ingest-rules';

function decideUpsertForStatus(
  status: 'utkast' | 'godkjent' | 'avvist' | null,
): 'write' | 'skip' {
  if (status && shouldSkipFinalizedStatus(status)) {
    return 'skip';
  }
  return 'write';
}

assert.equal(decideUpsertForStatus('godkjent'), 'skip');
assert.equal(decideUpsertForStatus('avvist'), 'skip');
assert.equal(decideUpsertForStatus('utkast'), 'write');
assert.equal(decideUpsertForStatus(null), 'write');

console.log('lib/valgomat/party-positions/ingest-finalized.test.ts ok');