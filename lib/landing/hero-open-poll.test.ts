import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { PollRecord } from '@/lib/polls/types';
import { ballotShouldShowDistribution } from '@/lib/polls/ballot-distribution-layout';
import {
  computeLandingOpenPollsSnapshot,
  pickNearestOpenPoll,
} from '@/lib/landing/home-data';

const root = process.cwd();

const basePoll = (overrides: Partial<PollRecord> = {}): PollRecord => ({
  id: 'poll-1',
  track: 'stortinget',
  status: 'open',
  title: 'Pensjonsalder og pensjonsreform',
  neutralSummary: '',
  sourceUrls: [],
  stortingetIssueId: '1',
  citizenInitiativeId: null,
  opensAt: null,
  closesAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  expiredAt: null,
  restoredAt: null,
  generationMetadata: {},
  ...overrides,
});

const now = new Date('2026-12-07T12:00:00.000Z').getTime();

assert.equal(pickNearestOpenPoll([], now), null);
assert.equal(
  pickNearestOpenPoll([basePoll({ id: 'only' })], now)?.id,
  'only',
  'uten frist → første åpne',
);

const sooner = basePoll({ id: 'soon', closesAt: '2026-12-08T22:59:00.000Z' });
const later = basePoll({ id: 'late', closesAt: '2026-12-15T22:59:00.000Z' });
assert.equal(pickNearestOpenPoll([later, sooner], now)?.id, 'soon');

const sectionSrc = readFileSync(
  join(root, 'components/hero-live-stats-section.tsx'),
  'utf8',
);
const cardSrc = readFileSync(join(root, 'components/hero-open-poll-card.tsx'), 'utf8');
const ballotSrc = readFileSync(join(root, 'components/hero-open-poll-ballot.tsx'), 'utf8');
const pollBallotSrc = readFileSync(join(root, 'components/polls/poll-ballot.tsx'), 'utf8');

assert.match(sectionSrc, /HeroOpenPollCard/, 'hero viser åpen avstemning i kort');
assert.match(cardSrc, /formatPollDisplayTitle/, 'viser avstemningstittel');
assert.match(cardSrc, /Se alle avstemninger/, 'lenke til alle avstemninger');
assert.match(cardSrc, /dynamic\(/, 'stemmeknapper lazy-loades');
assert.match(ballotSrc, /PollBallot/, 'gjenbruker poll-ballot');
assert.match(ballotSrc, /guestVoteIntent/, 'gjest kan velge svar');
assert.match(ballotSrc, /readStashedPollChoice/, 'gjenoppretter valg etter innlogging');
assert.match(ballotSrc, /routes\.home/, 'retur til forsiden etter innlogging');
assert.match(pollBallotSrc, /stashPollChoice/, 'cast_poll_vote-flyt via /api/polls');
assert.match(pollBallotSrc, /guestVoteIntent/, 'gjestestemme fra hero');

const snapshot = computeLandingOpenPollsSnapshot([sooner, later], { soon: 4, late: 1 }, now);
assert.equal(snapshot.openCount, 2);

const underThreshold = { ja: 2, nei: 1, blank: 0, total: 3 };
assert.equal(
  ballotShouldShowDistribution(underThreshold, true, false),
  false,
  'ingen fordeling før terskel uten stemme',
);
assert.equal(
  ballotShouldShowDistribution(underThreshold, true, true),
  false,
  'ingen fordeling før terskel selv etter stemme',
);
const atThreshold = { ja: 3, nei: 2, blank: 0, total: 5 };
assert.equal(
  ballotShouldShowDistribution(atThreshold, true, false),
  false,
  'skjult før bruker har stemt',
);
assert.equal(
  ballotShouldShowDistribution(atThreshold, true, true),
  true,
  'synlig etter stemme',
);

console.log('lib/landing/hero-open-poll.test.ts: ok');