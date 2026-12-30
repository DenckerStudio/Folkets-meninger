import assert from 'node:assert/strict';
import {
  buildNewsletterItemsFromPicks,
  scorePollForNewsletter,
  selectBlogPostsForNewsletter,
  selectPollsForNewsletter,
  selectStortingSakerForNewsletter,
} from '@/lib/admin/nyhetsbrev/select-content';

const window = {
  start: new Date('2026-12-19T07:00:00.000Z'),
  end: new Date('2026-12-26T07:00:00.000Z'),
};

const blogs = selectBlogPostsForNewsletter(
  [
    {
      id: 'a',
      slug: 'a',
      title: 'A',
      publishedAtIso: '2026-12-20T10:00:00.000Z',
      url: 'https://example.test/blogg/a',
    },
    {
      id: 'old',
      slug: 'old',
      title: 'Old',
      publishedAtIso: '2026-12-01T10:00:00.000Z',
      url: 'https://example.test/blogg/old',
    },
  ],
  window,
);
assert.equal(blogs.length, 1);
assert.equal(blogs[0]?.slug, 'a');

assert.ok(scorePollForNewsletter({ status: 'open', createdAtIso: '', totalVotes: 10 }) > 50);

const polls = selectPollsForNewsletter(
  [
    {
      id: 'p1',
      title: 'P1',
      status: 'open',
      createdAtIso: '2026-12-21T10:00:00.000Z',
      issueId: '1',
      url: 'https://example.test/sak/1',
      totalVotes: 20,
      jaPercent: 40,
      neiPercent: 35,
      blankPercent: 25,
      votesInWindow: true,
    },
    {
      id: 'p-low',
      title: 'Lav',
      status: 'open',
      createdAtIso: '2026-11-01T10:00:00.000Z',
      issueId: null,
      url: 'https://example.test/avstemninger',
      totalVotes: 2,
      jaPercent: null,
      neiPercent: null,
      blankPercent: null,
      votesInWindow: true,
    },
    {
      id: 'p-stale',
      title: 'Stale',
      status: 'open',
      createdAtIso: '2026-11-01T10:00:00.000Z',
      issueId: null,
      url: 'https://example.test/avstemninger',
      totalVotes: 50,
      jaPercent: 40,
      neiPercent: 35,
      blankPercent: 25,
    },
  ],
  window,
);
assert.equal(polls.length, 2);

const saker = selectStortingSakerForNewsletter([
  {
    issueId: '2',
    title: 'Sak 2',
    url: 'https://example.test/sak/2',
    reasonLabel: 'Votering',
    activityAtIso: '2026-12-22T12:00:00.000Z',
    importanceScore: 100,
  },
  {
    issueId: '1',
    title: 'Sak 1',
    url: 'https://example.test/sak/1',
    reasonLabel: 'Oppsummering',
    activityAtIso: '2026-12-23T12:00:00.000Z',
    importanceScore: 50,
  },
]);
assert.equal(saker[0]?.issueId, '2');

const withStats = buildNewsletterItemsFromPicks({
  blogs: [],
  polls: [],
  saker: [],
  stats: {
    windowStartIso: window.start.toISOString(),
    windowEndIso: window.end.toISOString(),
    newUsers: 1200,
    votesCast: 45,
  },
});
const statsItem = withStats.find((i) => i.kind === 'stats');
assert.ok(statsItem);
assert.equal(statsItem?.meta?.newUsers, 1200);
assert.equal(statsItem?.meta?.votesCast, 45);
assert.match(statsItem?.teaser ?? '', /1\s?200/);
assert.match(statsItem?.teaser ?? '', /45/);

console.log('lib/admin/nyhetsbrev/select-content.test.ts: ok');