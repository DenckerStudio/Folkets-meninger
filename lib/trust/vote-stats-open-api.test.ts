import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  VOTE_STATS_LICENSE_ATTRIBUTION,
  VOTE_STATS_LICENSE_IDENTIFIER,
  VOTE_STATS_LICENSE_LINK_HEADER,
  VOTE_STATS_LICENSE_NAME,
  VOTE_STATS_LICENSE_URL,
  voteStatsOpenApiResponseHeaders,
} from '@/lib/trust/vote-stats-open-api';

assert.equal(
  VOTE_STATS_LICENSE_NAME,
  'Norsk lisens for offentlige data (NLOD) 2.0',
);
assert.equal(VOTE_STATS_LICENSE_URL, 'https://data.norge.no/nlod/no/2.0');
assert.equal(VOTE_STATS_LICENSE_ATTRIBUTION, 'Folkets Meninger');
assert.equal(VOTE_STATS_LICENSE_IDENTIFIER, 'NLOD-2.0');
assert.equal(
  VOTE_STATS_LICENSE_LINK_HEADER,
  '<https://data.norge.no/nlod/no/2.0>; rel="license"',
);

const headers = voteStatsOpenApiResponseHeaders();
assert.equal(headers.Link, VOTE_STATS_LICENSE_LINK_HEADER);
assert.equal(headers['X-License'], VOTE_STATS_LICENSE_IDENTIFIER);

const routeSrc = readFileSync(
  join(process.cwd(), 'app/api/public/vote-stats/route.ts'),
  'utf8',
);
assert.match(routeSrc, /voteStatsOpenApiResponseHeaders/);
assert.match(routeSrc, /VOTE_STATS_LICENSE_JSON/);

console.log('lib/trust/vote-stats-open-api.test.ts: ok');