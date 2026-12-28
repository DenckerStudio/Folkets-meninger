import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';

const reelReviewPath = join(process.cwd(), 'components/admin/reel-draft-review.tsx');
assert.equal(
  existsSync(reelReviewPath),
  false,
  'reel-draft-review.tsx skal fjernes når ReelDraftReview ikke brukes',
);

const godkjenningSrc = readFileSync(
  join(process.cwd(), 'apps/admin/app/dashboard/admin/godkjenning/admin-godkjenning-client.tsx'),
  'utf8',
);
assert.doesNotMatch(godkjenningSrc, /ReelDraftReview/);

console.log('lib/admin/mobile-phase1/reel-retired.test.ts: ok');