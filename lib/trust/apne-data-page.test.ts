import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMarketingPath, routes } from '@/lib/routes';
import { MIN_PUBLIC_AGGREGATE_N } from '@/lib/public-aggregate/constants';
import {
  VOTE_STATS_API_PATH,
  VOTE_STATS_MIN_VOTES_THRESHOLD,
} from '@/lib/trust/vote-stats-open-api';

assert.equal(routes.apneData, '/apne-data');
assert.equal(VOTE_STATS_API_PATH, '/api/public/vote-stats');
assert.equal(VOTE_STATS_MIN_VOTES_THRESHOLD, MIN_PUBLIC_AGGREGATE_N);
assert.equal(MIN_PUBLIC_AGGREGATE_N, 5);
assert.equal(isMarketingPath(routes.apneData), true);

const pageSrc = readFileSync(join(process.cwd(), 'app/apne-data/page.tsx'), 'utf8');
assert.match(pageSrc, /routes\.apneData/);
assert.match(pageSrc, /VOTE_STATS_MIN_VOTES_THRESHOLD/);

const footerSrc = readFileSync(join(process.cwd(), 'components/landing-footer.tsx'), 'utf8');
assert.match(footerSrc, /routes\.apneData/);

const innsiktSrc = readFileSync(join(process.cwd(), 'app/dashboard/innsikt/page.tsx'), 'utf8');
assert.match(innsiktSrc, /routes\.apneData/);

console.log('lib/trust/apne-data-page.test.ts: ok');