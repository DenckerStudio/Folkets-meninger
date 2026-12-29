import assert from 'node:assert/strict';
import { textRelevanceScore } from '@/lib/admin/research/sakssok/query-terms';

const query = 'Tesla FSD godkjenning i Norge';
const approvalHeadline =
  'Grønt lys for delvis selv-kjørende Teslaer i EU etter at EU godkjenner Teslas system';

const scoreOldStem = textRelevanceScore(approvalHeadline, query, []);
assert.ok(
  scoreOldStem >= 0.35,
  `expected inflected headline to match (score=${scoreOldStem})`,
);

const unrelated = 'Ny studie om potter og planter i hagen';
assert.ok(
  textRelevanceScore(unrelated, query, []) < 0.2,
  'unrelated headline should score low',
);

console.log('query-terms.test.ts: ok');