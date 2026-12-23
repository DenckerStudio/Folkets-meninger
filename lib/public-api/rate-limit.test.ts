import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkRateLimitMemory } from '@/lib/rate-limit-memory';
import {
  PUBLIC_RESEARCH_TOPICS_IP_LIMIT,
  PUBLIC_RESEARCH_TOPICS_IP_WINDOW_MS,
  PUBLIC_VOTE_STATS_IP_LIMIT,
  PUBLIC_VOTE_STATS_IP_WINDOW_MS,
  publicResearchTopicsRateLimitKey,
  publicVoteStatsRateLimitKey,
} from '@/lib/public-api/rate-limit';

const voteKey = publicVoteStatsRateLimitKey('203.0.113.9');
for (let i = 0; i < PUBLIC_VOTE_STATS_IP_LIMIT; i += 1) {
  const allowed = checkRateLimitMemory(
    voteKey,
    PUBLIC_VOTE_STATS_IP_LIMIT,
    PUBLIC_VOTE_STATS_IP_WINDOW_MS,
  );
  assert.equal(allowed.ok, true, `vote-stats request ${i + 1}`);
}
const voteDenied = checkRateLimitMemory(
  voteKey,
  PUBLIC_VOTE_STATS_IP_LIMIT,
  PUBLIC_VOTE_STATS_IP_WINDOW_MS,
);
assert.equal(voteDenied.ok, false);

const topicsKey = publicResearchTopicsRateLimitKey('198.51.100.2');
for (let i = 0; i < PUBLIC_RESEARCH_TOPICS_IP_LIMIT; i += 1) {
  const allowed = checkRateLimitMemory(
    topicsKey,
    PUBLIC_RESEARCH_TOPICS_IP_LIMIT,
    PUBLIC_RESEARCH_TOPICS_IP_WINDOW_MS,
  );
  assert.equal(allowed.ok, true, `research-topics request ${i + 1}`);
}
const topicsDenied = checkRateLimitMemory(
  topicsKey,
  PUBLIC_RESEARCH_TOPICS_IP_LIMIT,
  PUBLIC_RESEARCH_TOPICS_IP_WINDOW_MS,
);
assert.equal(topicsDenied.ok, false);

for (const routePath of [
  'app/api/public/vote-stats/route.ts',
  'app/api/public/research-topics/route.ts',
]) {
  const src = readFileSync(join(process.cwd(), routePath), 'utf8');
  assert.match(src, /checkRateLimit/, `${routePath} must call checkRateLimit`);
  assert.match(src, /status: 429/, `${routePath} must return 429 when limited`);
  assert.match(src, /Retry-After/, `${routePath} must set Retry-After header`);
}

console.log('lib/public-api/rate-limit.test.ts: ok');