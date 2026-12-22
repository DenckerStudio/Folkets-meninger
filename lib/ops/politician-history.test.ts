import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  normalizePoliticianHistoryTopicFilter,
  parsePoliticianHistoryLimit,
  POLITICIAN_HISTORY_MAX_LIMIT,
} from '@/lib/ops/politician-history-params';

const limit10 = parsePoliticianHistoryLimit('10');
assert.equal(limit10.ok, true);
if (limit10.ok) assert.equal(limit10.limit, 10);

const bad = parsePoliticianHistoryLimit(String(POLITICIAN_HISTORY_MAX_LIMIT + 1));
assert.equal(bad.ok, false);

assert.equal(normalizePoliticianHistoryTopicFilter(null, ' klima '), 'klima');
assert.equal(normalizePoliticianHistoryTopicFilter(' skatt ', null), 'skatt');
assert.equal(normalizePoliticianHistoryTopicFilter(null, null), null);

const historySrc = readFileSync(join(process.cwd(), 'lib/ops/politician-history.ts'), 'utf8');
assert.match(historySrc, /party_promises: PoliticianHistoryPartyPromiseItem\[\]/);

console.log('lib/ops/politician-history.test.ts ok');