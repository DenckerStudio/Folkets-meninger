import assert from 'node:assert/strict';
import React, { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FrontpageVoteringStrip } from '@/components/frontpage/frontpage-votering-strip';
import { FrontpageHeroSection } from '@/components/frontpage/frontpage-hero-section';
import type { SakVotering } from '@/lib/alignment/types';
import type { BlogPostPublic } from '@/lib/blog/types';
import type { OpinionListItem } from '@/lib/opinions/types';
import type { PollRecord } from '@/lib/polls/types';
import type { SakListItem } from '@/lib/stortinget';
import { FRONTPAGE_EDITORIAL_MAX_AGE_MS } from '@/lib/landing/frontpage-copy';
import {
  buildSecondarySakCards,
  mapVoteringToStripItem,
  selectFrontpageRecordedVote,
  pickFeaturedHero,
  shapeFrontpagePollCards,
  shapeClosedPollCards,
  shapeFrontpageHearingCards,
  shapeFrontpageAnalysisCards,
  shapeVoteringStripItems,
  sortOpinionsByEngagement,
} from '@/lib/landing/frontpage-data';
import { routes } from '@/lib/routes';

// tsx's standalone JSX transform (as in the other component render tests).
(globalThis as typeof globalThis & { React: typeof React }).React = React;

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
// Authentic fixtures: Stortinget's public export /eksport/voteringer?sakid=<id>&format=json
// shows amendment/section votes with actual counts and separate whole-law votes adopted
// without numerical counts (-1/-1). Captured 2027-01-01; never mistake either for the other.
const officialIssue = (id: string) => ({ id, title: 'Lovsak ' + id, votedAt: new Date('2026-12-11T12:00:00Z') });
const officialVote = (sak_id: number, votering_id: number, votering_tema: string, timestamp: number,
    vedtatt: boolean, antall_for: number, antall_mot: number, personlig_votering = true): SakVotering =>
  ({ sak_id, votering_id, votering_tema, votering_tid: `/Date(${timestamp}+0100)/`, vedtatt,
    antall_for, antall_mot, personlig_votering, fri_votering: false, alternativ_votering_id: -1 });

const authenticSets = [
  {
    issueId: '200519',
    votes: [
      officialVote(200519, 28918, 'Forslag nr. 1 på vegne av R.', 1796996226180, false, 10, 91),
      officialVote(200519, 28919, 'Innstillingens tilråding', 1796996255877, true, -1, -1, false),
      officialVote(200519, 28920, 'Lovens overskrift og loven i sin helhet.', 1796996265147, true, -1, -1, false),
    ],
    expected: [28918, 'Forslag nr. 1 på vegne av R.', 'Forkastet', 10, 91],
  },
  {
    issueId: '200473',
    votes: [
      officialVote(200473, 28852, 'Forslag nr. 1 på vegne av FrP og R.', 1796738840203, false, 39, 62),
      officialVote(200473, 28853, 'Stor bokstav A, B, C og D.', 1796738863810, true, -1, -1, false),
      officialVote(200473, 28854, 'Lovenes overskrift og lovene i sin helhet.', 1796738872893, true, -1, -1, false),
    ],
    expected: [28852, 'Forslag nr. 1 på vegne av FrP og R.', 'Forkastet', 39, 62],
  },
  {
    issueId: '200405',
    votes: [
      officialVote(200405, 28910, 'Forslag nr. 3 på vegne av SV og R.', 1796995980040, false, 10, 91),
      officialVote(200405, 28911, 'Forslag nr. 4 på vegne av SV og R.', 1796995998520, false, 12, 88),
      officialVote(200405, 28912, 'Forslag nr. 2 på vegne av FrP.', 1796996015067, false, 29, 71),
      officialVote(200405, 28913, 'Forslag nr. 1 på vegne av FrP, H og KrF.', 1796996036053, false, 49, 52),
      officialVote(200405, 28914, 'Romertall I Ny § 6 a', 1796996072713, true, 52, 49),
      officialVote(200405, 28915, 'Romertall I § 9', 1796996098280, true, 58, 43),
      officialVote(200405, 28916, 'Resten av romertall I samt romertallene II og III', 1796996113777, true, -1, -1, false),
      officialVote(200405, 28917, 'Lovens overskrift og loven i sin helhet.', 1796996180097, true, -1, -1, false),
    ],
    expected: [28915, 'Romertall I § 9', 'Vedtatt', 58, 43],
  },
];
for (const { issueId, votes, expected } of authenticSets) {
  const issue = officialIssue(issueId);
  const selected = selectFrontpageRecordedVote(issueId, votes, new Date('2027-01-01T12:00:00Z'));
  const card = mapVoteringToStripItem(issue, selected);
  assert.ok(card);
  assert.deepEqual([card.voteId, card.voteTopic, card.outcomeLabel, card.antallFor, card.antallMot], expected);
  assert.equal(card.caseTitle, issue.title);
  assert.equal(card.href, routes.sak(issueId));
  const rendered = renderToStaticMarkup(createElement(FrontpageVoteringStrip, { items: [card] }));
  assert.ok(rendered.includes(card.voteTopic), 'actual rendered card includes the official individual vote topic');
  assert.ok(rendered.includes(`Utfall i voteringen: ${card.outcomeLabel}`));
  assert.ok(rendered.includes(`Sak: ${card.caseTitle}`));
  assert.ok(rendered.includes(`Voterings-ID ${card.voteId}`));
  assert.ok(rendered.includes(`For ${card.antallFor} · Mot ${card.antallMot}`));
  assert.ok(votes.at(-1)?.vedtatt, 'separate whole-law vote actually adopted');
  assert.equal(mapVoteringToStripItem(issue, votes.at(-1)!), null, "no numerical count: omit, do not substitute another vote's count");
}
for (const invalid of [
  {...votering, votering_id: 0},
  {...votering, votering_tema: '—'},
  {...votering, votering_tema: null},
  {...votering, votering_tema: '   '},
  {...votering, sak_id: 999},
]) {
  assert.equal(mapVoteringToStripItem(officialIssue('50'), invalid), null);
  assert.equal(selectFrontpageRecordedVote('50', [invalid], new Date('2026-12-24T12:00:00Z')), null);
}
assert.equal(selectFrontpageRecordedVote('50', [votering], new Date('2026-12-18T12:00:00Z')), null, 'future vote omitted');
assert.equal(selectFrontpageRecordedVote('50', [votering], new Date('2027-03-01T12:00:00Z')), null, 'old vote omitted');
assert.equal(selectFrontpageRecordedVote('50', [{ ...votering, votering_tema: null, fri_votering: true }, votering], new Date('2026-12-24T12:00:00Z')), votering, 'valid alternate retained instead of misleading empty topic');
assert.equal(renderToStaticMarkup(createElement(FrontpageVoteringStrip, { items: [] })), '');
const compactHero = renderToStaticMarkup(createElement(FrontpageHeroSection, {
  hero: editorial,
  secondarySaker: buildSecondarySakCards([baseSak({id:'1'}), baseSak({id:'2'}), baseSak({id:'3'})], new Set()),
}));
assert.ok(compactHero.includes('sm:grid-cols-3'));
assert.ok(!compactHero.includes('min-h-[18rem]'), 'no oversized feature card minimum');
assert.equal(compactHero.match(/data-testid="frontpage-featured"/g)?.length, 1);
assert.equal(compactHero.match(/data-testid="frontpage-secondary-case"/g)?.length, 3);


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