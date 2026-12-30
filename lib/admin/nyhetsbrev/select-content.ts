import { MIN_PUBLIC_AGGREGATE_N } from '@/lib/public-aggregate/constants';

const POLL_STATS_DISCLAIMER =
  'Tallene er anonyme aggregerte stemmer fra brukere i appen — ikke offisielle meningsmålinger.';
import type { NyhetsbrevDraftItem, NyhetsbrevWeekStats } from '@/lib/admin/nyhetsbrev/types';
import type { NyhetsbrevWeekWindow } from '@/lib/admin/nyhetsbrev/window';
import { formatNorwegianDateForDisplay } from '@/lib/format/date';

export type BlogPostPick = {
  id: string;
  slug: string;
  title: string;
  publishedAtIso: string;
  url: string;
};

export type PollPickRow = {
  id: string;
  title: string;
  status: string;
  createdAtIso: string;
  issueId: string | null;
  url: string;
  jaPercent: number | null;
  neiPercent: number | null;
  blankPercent: number | null;
  totalVotes: number;
  votesInWindow?: boolean;
};

export type StortingPickRow = {
  issueId: string;
  title: string;
  url: string;
  reasonLabel: string;
  activityAtIso: string;
  importanceScore: number;
};

export function selectBlogPostsForNewsletter(
  posts: BlogPostPick[],
  window: Pick<NyhetsbrevWeekWindow, 'start' | 'end'>,
  limit = 8,
): BlogPostPick[] {
  return posts
    .filter((post) => {
      const published = new Date(post.publishedAtIso);
      return (
        !Number.isNaN(published.getTime()) &&
        published.getTime() >= window.start.getTime() &&
        published.getTime() <= window.end.getTime()
      );
    })
    .sort((a, b) => Date.parse(b.publishedAtIso) - Date.parse(a.publishedAtIso))
    .slice(0, limit);
}

export function scorePollForNewsletter(row: Pick<PollPickRow, 'status' | 'createdAtIso' | 'totalVotes'>): number {
  let score = 0;
  if (row.status === 'open') score += 50;
  if (row.totalVotes >= MIN_PUBLIC_AGGREGATE_N) score += 30;
  score += Math.min(row.totalVotes, 500) / 10;
  return score;
}

export function selectPollsForNewsletter(
  rows: PollPickRow[],
  window: Pick<NyhetsbrevWeekWindow, 'start' | 'end'>,
  limit = 6,
): PollPickRow[] {
  const inWindow = rows.filter((row) => {
    const created = new Date(row.createdAtIso);
    const createdInWindow =
      !Number.isNaN(created.getTime()) &&
      created.getTime() >= window.start.getTime() &&
      created.getTime() <= window.end.getTime();
    const activityInWindow = createdInWindow || row.votesInWindow === true;
  return activityInWindow;
  });
  return inWindow
    .sort((a, b) => scorePollForNewsletter(b) - scorePollForNewsletter(a))
    .slice(0, limit);
}

export function selectStortingSakerForNewsletter(
  rows: StortingPickRow[],
  limit = 6,
): StortingPickRow[] {
  return [...rows]
    .sort((a, b) => {
      if (b.importanceScore !== a.importanceScore) return b.importanceScore - a.importanceScore;
      return Date.parse(b.activityAtIso) - Date.parse(a.activityAtIso);
    })
    .slice(0, limit);
}

export function buildNewsletterItemsFromPicks(input: {
  blogs: BlogPostPick[];
  polls: PollPickRow[];
  saker: StortingPickRow[];
  stats: NyhetsbrevWeekStats;
}): NyhetsbrevDraftItem[] {
  const items: NyhetsbrevDraftItem[] = [];

  for (const blog of input.blogs) {
    items.push({
      id: `blog:${blog.slug}`,
      kind: 'blog',
      blockId: 'blogg',
      title: blog.title,
      url: blog.url,
      eventDate: formatNorwegianDateForDisplay(blog.publishedAtIso),
    });
  }

  for (const poll of input.polls) {
    const parts: string[] = [];
    if (poll.jaPercent != null) parts.push(`Ja ${poll.jaPercent} %`);
    if (poll.neiPercent != null) parts.push(`Nei ${poll.neiPercent} %`);
    if (poll.blankPercent != null) parts.push(`Blank ${poll.blankPercent} %`);
    const teaser =
      poll.totalVotes >= MIN_PUBLIC_AGGREGATE_N
        ? `${poll.totalVotes.toLocaleString('nb-NO')} stemmer (${parts.join(', ')}). ${POLL_STATS_DISCLAIMER}`
        : 'Ny eller aktiv avstemning — les og stem i appen.';
    items.push({
      id: `poll:${poll.id}`,
      kind: 'poll',
      blockId: 'avstemninger',
      title: poll.title,
      url: poll.url,
      teaser,
      eventDate: formatNorwegianDateForDisplay(poll.createdAtIso),
      meta: { totalVotes: poll.totalVotes },
    });
  }

  for (const sak of input.saker) {
    items.push({
      id: `sak:${sak.issueId}`,
      kind: 'sak',
      blockId: 'stortinget',
      title: sak.title,
      url: sak.url,
      teaser: sak.reasonLabel,
      eventDate: formatNorwegianDateForDisplay(sak.activityAtIso),
    });
  }

  items.push({
    id: 'stats:week',
    kind: 'stats',
    blockId: 'tall',
    title: 'Tall for uka',
    url: '',
    teaser: `${input.stats.newUsers.toLocaleString('nb-NO')} nye brukere og ${input.stats.votesCast.toLocaleString('nb-NO')} avgitte stemmer i perioden.`,
    eventDate: null,
    meta: {
      newUsers: input.stats.newUsers,
      votesCast: input.stats.votesCast,
    },
  });

  return items;
}

export function buildBlocksFromItems(items: NyhetsbrevDraftItem[]): Array<{
  id: NyhetsbrevDraftItem['blockId'];
  title: string;
  itemIds: string[];
}> {
  const titles: Record<NyhetsbrevDraftItem['blockId'], string> = {
    blogg: 'Ukens blogginnlegg',
    avstemninger: 'Nye og aktive avstemninger',
    stortinget: 'Viktige saker og voteringer på Stortinget',
    tall: 'Tall for uka',
  };
  const order: NyhetsbrevDraftItem['blockId'][] = ['blogg', 'avstemninger', 'stortinget', 'tall'];
  return order.map((id) => ({
    id,
    title: titles[id],
    itemIds: items.filter((item) => item.blockId === id).map((item) => item.id),
  }));
}