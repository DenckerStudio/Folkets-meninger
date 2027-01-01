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
  shapeClosedPollCards,
  shapeFrontpageHearingCards,
  shapeFrontpageAnalysisCards,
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
  votering_tid: '2026-12-19T15:00:00Z',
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
assert.match(strip[0]?.votedAtLabel ?? '', /19\. desember/);
assert.equal(mapVoteringToStripItem({ id: '50', title: 'Sak', votedAt: new Date() }, { ...votering, vedtatt: undefined }), null);
assert.equal(mapVoteringToStripItem({ id: '50', title: 'Sak', votedAt: new Date() }, { ...votering, antall_for: -1 }), null);
assert.equal(mapVoteringToStripItem({ id: '50', title: 'Sak', votedAt: new Date() }, { ...votering, antall_mot: undefined }), null);
assert.equal(mapVoteringToStripItem({ id: '50', title: 'Sak', votedAt: new Date() }, { ...votering, votering_tid: null }), null);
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

assert.equal(shapeFrontpagePollCards([pollA], { p1: 1 }, 1, now)[0].totalVotes, null);
const closedCards = shapeClosedPollCards([
  { ...pollA, id:'p2', status:'closed' },
  { ...pollA, id:'expired-open', closesAt:'2026-12-23T12:00:00Z' },
  { ...pollA, id:'future', opensAt:'2026-12-25T12:00:00Z' },
  { ...pollA, id:'bad', closesAt:'not-a-date' },
  { ...pollA, id:'draft', status:'draft' },
  { ...pollA, id:'system', track:'system', status:'closed' },
  pollA,
], now);
assert.deepEqual(closedCards.map(c=>c.id), ['p2','expired-open']);
assert.ok(closedCards.every(c=>c.closed && c.totalVotes === null));

const hearing = { id:'1', horing_status:'Aktiv', innspillsfrist:'2026-12-27T11:00:00Z',
  horing_sak_info_liste:[{sak_tittel:'Ekte høring'}], komite:{navn:'Komite'} };
const hearingCards = shapeFrontpageHearingCards([
  hearing,
  { ...hearing, id:'2', innspillsfrist:'2026-12-26T12:00:00Z' },
  { ...hearing, id:'3', horing_status:'Planlagt' },
  { ...hearing, id:'4', innspillsfrist:'2026-12-23T12:00:00Z' },
  { ...hearing, id:'5', innspillsfrist:undefined },
  { ...hearing, id:'6', horing_status:'Avlyst' },
  { ...hearing, id:'7', horing_sak_info_liste:[] },
  hearing,
], new Date(now));
assert.deepEqual(hearingCards.map(c=>c.id), ['2','1']);
assert.equal(hearingCards[0].href, routes.horing('2'));
assert.match(hearingCards[0].deadlineLabel,/26\. desember/);
assert.equal(shapeFrontpageHearingCards([],new Date(now)).length,0);

const analysisCards = shapeFrontpageAnalysisCards([
  baseBlog(), baseBlog({slug:'another'}), baseBlog({slug:'another'}),
  baseBlog({slug:'future',published_at:'2026-12-25T00:00:00Z'}),
  baseBlog({slug:'invalid',published_at:'invalid'}),
],editorial,new Date(now));
assert.deepEqual(analysisCards.map(c=>c.href),[routes.bloggPost('another')]);
assert.match(analysisCards[0].dateLabel, /20\. desember/);
assert.equal(shapeFrontpageAnalysisCards([],null,new Date(now)).length,0);
console.log('lib/landing/frontpage-data.test.ts: ok');