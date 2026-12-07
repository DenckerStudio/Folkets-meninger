import assert from 'node:assert/strict';
import { MIN_PUBLIC_AGGREGATE_N } from '@/lib/public-aggregate/constants';
import {
  pollVoteProgressFilledSegments,
  pollVoteProgressMessage,
  pollVoteProgressPhase,
} from '@/lib/polls/poll-vote-progress';

assert.equal(pollVoteProgressPhase(0, true), 'open_below');
assert.equal(pollVoteProgressPhase(0, false), 'closed_below');
assert.equal(pollVoteProgressPhase(4, true), 'open_below');
assert.equal(pollVoteProgressPhase(4, false), 'closed_below');
assert.equal(pollVoteProgressPhase(MIN_PUBLIC_AGGREGATE_N, true), 'revealed');
assert.equal(pollVoteProgressPhase(MIN_PUBLIC_AGGREGATE_N, false), 'revealed');

assert.equal(pollVoteProgressMessage(0, true), 'Bli den første til å stemme');
assert.equal(
  pollVoteProgressMessage(1, true),
  `1 av ${MIN_PUBLIC_AGGREGATE_N} stemmer før resultatet vises`,
);
assert.equal(
  pollVoteProgressMessage(4, true),
  `4 av ${MIN_PUBLIC_AGGREGATE_N} stemmer før resultatet vises`,
);
assert.equal(pollVoteProgressMessage(0, false), 'For få stemte til at fordelingen vises.');
assert.equal(pollVoteProgressMessage(3, false), 'For få stemte til at fordelingen vises.');
assert.equal(pollVoteProgressMessage(5, true), '5 stemmer');
assert.equal(pollVoteProgressMessage(6, false), '6 stemmer');

assert.equal(pollVoteProgressFilledSegments(0), 0);
assert.equal(pollVoteProgressFilledSegments(3), 3);
assert.equal(pollVoteProgressFilledSegments(4), 4);
assert.equal(pollVoteProgressFilledSegments(MIN_PUBLIC_AGGREGATE_N), MIN_PUBLIC_AGGREGATE_N);
assert.equal(pollVoteProgressFilledSegments(99), MIN_PUBLIC_AGGREGATE_N);

console.log('lib/polls/poll-vote-progress.test.ts: ok');