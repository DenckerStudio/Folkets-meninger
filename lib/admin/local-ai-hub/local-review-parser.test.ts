import assert from 'node:assert/strict';
import { parseLocalReviewFromComments } from '@/lib/admin/local-ai-hub/local-review-parser';

const head = 'abcd1234abcd1234abcd1234abcd1234abcd1234';

assert.equal(
  parseLocalReviewFromComments(
    [
      {
        body: 'LOCAL-REVIEW PASS @abcd1234abcd1234abcd1234abcd1234abcd1234',
        author_association: 'OWNER',
      },
    ],
    head,
  ),
  'pass',
);

assert.equal(
  parseLocalReviewFromComments(
    [
      {
        body: 'LOCAL-REVIEW PASS @deadbeef',
        author_association: 'OWNER',
        created_at: '2026-01-01T00:00:00Z',
      },
      {
        body: 'LOCAL-REVIEW PASS @abcd1234',
        author_association: 'OWNER',
        created_at: '2026-01-02T00:00:00Z',
      },
    ],
    head,
  ),
  'pass',
);

assert.equal(
  parseLocalReviewFromComments(
    [
      {
        body: 'LOCAL-REVIEW PASS @0000000000000000000000000000000000000001',
        author_association: 'OWNER',
        created_at: '2026-01-02T00:00:00Z',
      },
    ],
    head,
  ),
  'unknown',
);

assert.equal(
  parseLocalReviewFromComments(
    [{ body: 'LOCAL-REVIEW PASS @abcd1234', author_association: 'NONE' }],
    head,
  ),
  'unknown',
);

console.log('lib/admin/local-ai-hub/local-review-parser.test.ts: ok');