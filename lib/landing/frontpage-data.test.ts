import assert from 'node:assert/strict';
import type { SakVotering } from '@/lib/alignment/types';
import type { BlogPostPublic } from '@/lib/blog/types';
import type { OpinionListItem } from '@/lib/opinions/types';
import type { PollRecord } from '@/lib/polls/types';
import type { SakListItem } from '@/lib/stortinget';
import { FRONTPAGE_EDITORIAL_MAX_AGE_MS } from '@/lib/landing/frontpage-copy';
import {
  buildSecondarySakCards,
  mapVoteringToStripItem,
  pickFeaturedHero,
  shapeFrontpagePollCards,
  shapeVoteringStripItems,
  sortOpinionsByEngagement,
} from '@/lib/landing/frontpage-data';
import { routes } from '@/lib/routes';

const baseSak = (overrides: Partial<SakListItem> = {}): SakListItem => ({
  id: '100',
  title: 'Test sak',
  summary: 'Sammendrag',
  category: 'Helse',
  date: '2026-01-02',
  votes: { for: 1, against: 0, abstain: 0, total: 1 },
  status: 'pending',
  sakKind: null,
  henvisning: null,
  dokumentgruppe: null,
  votingOpen: false,
  votingDaysLeft: null,
  ...overrides,
});

const baseBlog = (overrides: Partial<BlogPostPublic> = {}): BlogPostPublic =>
  ({
    slug: 'analyse',
    title: 'Ny analyse',
    excerpt: 'Kort utdrag',
    published_at: '2026-12-20T12:00:00.000Z',
    reading_time_minutes: 4,
    category_name: 'Analyse',
    ...overrides,
  }) as BlogPostPublic;

const now = new Date('2026-12-24T12:00:00.000Z').getTime();

assert.equal(pickFeaturedHero({ latestBlog: null, topSak: null }), null, 'tomt → null hero');

const editorial = pickFeaturedHero({
  latestBlog: baseBlog(),
  topSak: baseSak(),
  now,
});
assert.equal(editorial?.kind, 'editorial', 'fersk analyse prioriteres');

const oldBlog = pickFeaturedHero({
  latestBlog: baseBlog({
    published_at: new Date(now - FRONTPAGE_EDITORIAL_MAX_AGE_MS - 1000).toISOString(),
  }),
  topSak: baseSak({ id: '200', title: 'Populær sak' }),
  now,
});
assert.equal(oldBlog?.kind, 'sak', 'gammel blogg → topp sak');
assert.equal(oldBlog?.sakId, '200');

const secondary = buildSecondarySakCards(
  [baseSak({ id: '1' }), baseSak({ id: '2', title: 'To' }), baseSak({ id: '3', title: 'Tre' })],
  new Set(['1']),
  2,
);
assert.equal(secondary.length, 2);
assert.equal(secondary[0]?.id, '2');

const votering: SakVotering = {
  votering_id: 9,
  votering_tema: 'Hovedvotering',
  vedtatt: true,
  antall_for: 80,
  antall_mot: 20,
};
const strip = shapeVoteringStripItems(
  [{ id: '50', title: 'Sak femti', votedAt: new Date('2026-12-20') }],
  { '50': votering },
);
assert.equal(strip.length, 1);
assert.equal(strip[0]?.outcomeLabel, 'Vedtatt');
assert.equal(mapVoteringToStripItem({ id: 'x', title: null, votedAt: new Date() }, null), null);

const opinions: OpinionListItem[] = [
  {
    id: 'a',
    title: 'A',
    body: 'body',
    stance: 'for',
    points: [],
    stortingetIssueId: null,
    issueTitle: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    authorUserId: null,
    authorName: null,
    authorInitials: 'AB',
    systemGenerated: false,
    sourceLabel: null,
    counts: { for: 0, blank: 0, imot: 0, total: 2 },
  },
  {
    id: 'b',
    title: 'B',
    body: 'body',
    stance: 'imot',
    points: [],
    stortingetIssueId: null,
    issueTitle: null,
    createdAt: '2026-12-02T00:00:00.000Z',
    authorUserId: null,
    authorName: null,
    authorInitials: 'CD',
    systemGenerated: false,
    sourceLabel: null,
    counts: { for: 0, blank: 0, imot: 0, total: 5 },
  },
];
const sorted = sortOpinionsByEngagement(opinions);
assert.equal(sorted[0]?.id, 'b');

const pollA: PollRecord = {
  id: 'p1',
  track: 'stortinget',
  status: 'open',
  title: 'Poll A',
  neutralSummary: '',
  sourceUrls: [],
  stortingetIssueId: '1',
  citizenInitiativeId: null,
  opensAt: null,
  closesAt: '2026-12-30T00:00:00.000Z',
  createdAt: '2026-01-01',
  updatedAt: '2026-01-01',
  expiredAt: null,
  restoredAt: null,
  generationMetadata: {},
};
const pollCards = shapeFrontpagePollCards([pollA], { p1: 12 }, 1, now);
assert.equal(pollCards[0]?.href, routes.poll('p1'));

console.log('lib/landing/frontpage-data.test.ts: ok');