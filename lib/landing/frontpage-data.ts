import type { SakVotering } from '@/lib/alignment/types';
import type { BlogPostPublic } from '@/lib/blog/types';
import { listPublishedBlogPosts } from '@/lib/blog/service';
import { FRONTPAGE_EDITORIAL_MAX_AGE_MS } from '@/lib/landing/frontpage-copy';
import {
  computeLandingOpenPollsSnapshot,
  fetchLandingOpenPollsPayload,
  pickNearestOpenPoll,
  type LandingHeroOpenPoll,
  type LandingOpenPollsSnapshot,
} from '@/lib/landing/home-data';
import { formatLandingPollDeadline } from '@/lib/landing/display-time';
import { stanceLabel } from '@/lib/opinions/labels';
import { listCitizenOpinions } from '@/lib/opinions/service';
import type { OpinionListItem } from '@/lib/opinions/types';
import { formatPollDisplayTitle } from '@/lib/polls/display-title';
import { getPollTotals, isPollVotingOpen, listOpenPolls } from '@/lib/polls/service';
import type { PollRecord } from '@/lib/polls/types';
import { routes } from '@/lib/routes';
import type { SakTreatmentStatus } from '@/lib/sak-status';
import {
  formatVotingDaysLeftLabel,
  getLastPastVoteEventDate,
} from '@/lib/sak-voting-window';
import { getServiceSupabase } from '@/lib/supabase';
import { getPopularSaker } from '@/lib/stortinget-saker-cache';
import type { SakListItem, StortingetSakDetail } from '@/lib/stortinget';
import { formatDateNb } from '@/lib/stortinget-horinger';
import { fetchSakVoteringer, pickPrimaryVotering } from '@/lib/stortinget-voteringer';
import { filterRecentlyVotedFromSaksgang } from '@/lib/weekly-overview';

const FRONTPAGE_VOTERING_LOOKBACK_MS = 14 * 24 * 60 * 60 * 1000;
const FRONTPAGE_VOTERING_CANDIDATE_LIMIT = 14;
const FRONTPAGE_VOTERING_STRIP_LIMIT = 8;
const FRONTPAGE_OPINION_POOL = 16;
const FRONTPAGE_OPINION_SHOW = 4;
const FRONTPAGE_POLL_SHOW = 3;
const FRONTPAGE_SECONDARY_SAKER_LIMIT = 3;

export type FrontpageHeroKind = 'sak' | 'editorial';

export type FrontpageHero = {
  kind: FrontpageHeroKind;
  title: string;
  summary: string;
  href: string;
  badge: string;
  category: string | null;
  meta: string | null;
  /** Satt når kind er sak — brukes til å filtrere sekundærkort. */
  sakId?: string;
};

export type FrontpageSakCard = {
  id: string;
  title: string;
  summary: string;
  href: string;
  category: string;
  statusLabel: string;
  meta: string;
};

export type FrontpageVoteringStripItem = {
  issueId: string;
  title: string;
  href: string;
  outcomeLabel: 'Vedtatt' | 'Forkastet';
  antallFor: number;
  antallMot: number;
  votedAtLabel: string | null;
};

export type FrontpageOpinionCard = {
  id: string;
  title: string;
  excerpt: string;
  href: string;
  issueTitle: string | null;
  engagementTotal: number;
  stanceLabel: string;
};

export type FrontpagePollCard = {
  id: string;
  title: string;
  href: string;
  deadlineLabel: string | null;
  totalVotes: number | null;
};

export type FrontpageLoadFlags = {
  hero: boolean;
  voteringer: boolean;
  opinions: boolean;
  polls: boolean;
};

export type FrontpageData = {
  hero: FrontpageHero | null;
  secondarySaker: FrontpageSakCard[];
  voteringer: FrontpageVoteringStripItem[];
  opinions: FrontpageOpinionCard[];
  polls: FrontpagePollCard[];
  pollsSnapshot: LandingOpenPollsSnapshot | null;
  heroPoll: LandingHeroOpenPoll | null;
  loadFlags: FrontpageLoadFlags;
};

type IssueSaksgangRow = {
  id: string;
  title: string | null;
  detail_json: unknown;
};

export function sakTreatmentStatusLabel(status: SakTreatmentStatus): string {
  switch (status) {
    case 'pending':
      return 'Under behandling';
    case 'closed':
      return 'Ferdigbehandlet';
    default: {
      const _exhaustive: never = status;
      return _exhaustive;
    }
  }
}

function truncateText(text: string, maxLen: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, maxLen - 1).trimEnd()}…`;
}

export function pickFeaturedHero(input: {
  latestBlog: BlogPostPublic | null;
  topSak: SakListItem | null;
  now?: number;
}): FrontpageHero | null {
  const now = input.now ?? Date.now();

  if (input.latestBlog?.published_at) {
    const publishedMs = new Date(input.latestBlog.published_at).getTime();
    if (!Number.isNaN(publishedMs) && now - publishedMs <= FRONTPAGE_EDITORIAL_MAX_AGE_MS) {
      return {
        kind: 'editorial',
        title: input.latestBlog.title.trim(),
        summary: truncateText(input.latestBlog.excerpt || '', 280),
        href: routes.bloggPost(input.latestBlog.slug),
        badge: 'Analyse',
        category: input.latestBlog.category_name,
        meta: input.latestBlog.reading_time_minutes
          ? `${input.latestBlog.reading_time_minutes} min lesetid`
          : null,
      };
    }
  }

  if (input.topSak) {
    const sak = input.topSak;
    const meta =
      sak.votingOpen && sak.votingDaysLeft != null
        ? formatVotingDaysLeftLabel(sak.votingDaysLeft)
        : sak.date
          ? `Oppdatert ${sak.date}`
          : null;
    return {
      kind: 'sak',
      sakId: sak.id,
      title: sak.title.trim(),
      summary: truncateText(sak.summary || '', 280),
      href: routes.sak(sak.id),
      badge: sakTreatmentStatusLabel(sak.status),
      category: sak.category || null,
      meta,
    };
  }

  return null;
}

export function buildSecondarySakCards(
  popular: SakListItem[],
  excludeIds: ReadonlySet<string>,
  limit = FRONTPAGE_SECONDARY_SAKER_LIMIT,
): FrontpageSakCard[] {
  const cards: FrontpageSakCard[] = [];
  for (const sak of popular) {
    if (excludeIds.has(sak.id)) continue;
    const meta =
      sak.votingOpen && sak.votingDaysLeft != null
        ? formatVotingDaysLeftLabel(sak.votingDaysLeft) ?? ''
        : sak.date
          ? `Oppdatert ${sak.date}`
          : '';
    cards.push({
      id: sak.id,
      title: sak.title.trim(),
      summary: truncateText(sak.summary || '', 140),
      href: routes.sak(sak.id),
      category: sak.category || 'Stortinget',
      statusLabel: sakTreatmentStatusLabel(sak.status),
      meta,
    });
    if (cards.length >= limit) break;
  }
  return cards;
}

export function mapVoteringToStripItem(
  issue: { id: string; title: string | null; votedAt: Date },
  primary: SakVotering | null,
): FrontpageVoteringStripItem | null {
  if (!primary) return null;
  const antallFor = primary.antall_for ?? 0;
  const antallMot = primary.antall_mot ?? 0;
  if (antallFor + antallMot <= 0) return null;
  return {
    issueId: issue.id,
    title: issue.title?.trim() || `Sak ${issue.id}`,
    href: routes.sak(issue.id),
    outcomeLabel: primary.vedtatt ? 'Vedtatt' : 'Forkastet',
    antallFor,
    antallMot,
    votedAtLabel: formatDateNb(issue.votedAt),
  };
}

export function shapeVoteringStripItems(
  issues: Array<{ id: string; title: string | null; votedAt: Date }>,
  voteringerByIssueId: Readonly<Record<string, SakVotering | null>>,
  limit = FRONTPAGE_VOTERING_STRIP_LIMIT,
): FrontpageVoteringStripItem[] {
  const items: FrontpageVoteringStripItem[] = [];
  for (const issue of issues) {
    const mapped = mapVoteringToStripItem(issue, voteringerByIssueId[issue.id] ?? null);
    if (!mapped) continue;
    items.push(mapped);
    if (items.length >= limit) break;
  }
  return items;
}

export function sortOpinionsByEngagement(opinions: OpinionListItem[]): OpinionListItem[] {
  return [...opinions].sort((a, b) => {
    const engagementDiff = b.counts.total - a.counts.total;
    if (engagementDiff !== 0) return engagementDiff;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export function mapOpinionToFrontpageCard(opinion: OpinionListItem): FrontpageOpinionCard {
  return {
    id: opinion.id,
    title: opinion.title.trim(),
    excerpt: truncateText(opinion.body, 160),
    href: routes.opinion(opinion.id),
    issueTitle: opinion.issueTitle,
    engagementTotal: opinion.counts.total,
    stanceLabel: stanceLabel(opinion.stance),
  };
}

export function mapOpenPollToFrontpageCard(
  poll: PollRecord,
  totalsByPollId: Readonly<Record<string, number>>,
  now = Date.now(),
): FrontpagePollCard {
  const total = totalsByPollId[poll.id];
  return {
    id: poll.id,
    title: formatPollDisplayTitle(poll.title.trim() || 'Avstemning'),
    href: routes.poll(poll.id),
    deadlineLabel: poll.closesAt ? formatLandingPollDeadline(poll.closesAt, now) : null,
    totalVotes: typeof total === 'number' && total > 0 ? total : null,
  };
}

export function shapeFrontpagePollCards(
  openPolls: PollRecord[],
  totalsByPollId: Readonly<Record<string, number>>,
  limit = FRONTPAGE_POLL_SHOW,
  now = Date.now(),
): FrontpagePollCard[] {
  const featured = pickNearestOpenPoll(openPolls, now);
  const ordered: PollRecord[] = [];
  if (featured) ordered.push(featured);
  for (const poll of openPolls) {
    if (featured && poll.id === featured.id) continue;
    ordered.push(poll);
  }
  return ordered.slice(0, limit).map((poll) => mapOpenPollToFrontpageCard(poll, totalsByPollId, now));
}

async function loadRecentlyVotedIssueCandidates(
  now = new Date(),
): Promise<{ rows: Array<{ id: string; title: string | null; votedAt: Date }>; ok: boolean }> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return { rows: [], ok: false };
  }

  const window = {
    pastStart: new Date(now.getTime() - FRONTPAGE_VOTERING_LOOKBACK_MS),
    now,
  };

  try {
    const service = getServiceSupabase();
    const { data, error } = await service
      .from('stortinget_issues')
      .select('id, title, detail_json')
      .eq('ferdigbehandlet', true)
      .not('detail_json', 'is', null)
      .order('last_updated_at', { ascending: false, nullsFirst: false })
      .limit(120);

    if (error) {
      console.error('[frontpage] votering candidate query', error);
      return { rows: [], ok: false };
    }

    const rows = filterRecentlyVotedFromSaksgang((data ?? []) as IssueSaksgangRow[], window).slice(
      0,
      FRONTPAGE_VOTERING_CANDIDATE_LIMIT,
    );
    return { rows, ok: true };
  } catch (error) {
    console.error('[frontpage] votering candidates failed', error);
    return { rows: [], ok: false };
  }
}

async function loadPrimaryVotering(issueId: string): Promise<SakVotering | null> {
  const list = await fetchSakVoteringer(issueId);
  return pickPrimaryVotering(list);
}

async function loadVoteringStrip(now = new Date()): Promise<{
  items: FrontpageVoteringStripItem[];
  ok: boolean;
}> {
  const { rows, ok } = await loadRecentlyVotedIssueCandidates(now);
  if (!rows.length) {
    return { items: [], ok };
  }

  const pairs = await Promise.all(
    rows.map(async (row) => [row.id, await loadPrimaryVotering(row.id)] as const),
  );
  const byIssueId = Object.fromEntries(pairs) as Record<string, SakVotering | null>;
  return {
    items: shapeVoteringStripItems(rows, byIssueId),
    ok,
  };
}

async function loadOpenPollCards(now = Date.now()): Promise<{
  cards: FrontpagePollCard[];
  snapshot: LandingOpenPollsSnapshot | null;
  heroPoll: LandingHeroOpenPoll | null;
  ok: boolean;
}> {
  try {
    const [payload, polls] = await Promise.all([
      fetchLandingOpenPollsPayload(),
      listOpenPolls(40),
    ]);
    const openPolls = polls.filter((poll) => isPollVotingOpen(poll));
    const totalsEntries = await Promise.all(
      openPolls.map(async (poll) => {
        try {
          const totals = await getPollTotals(poll.id);
          return { id: poll.id, total: totals.total };
        } catch {
          return { id: poll.id, total: 0 };
        }
      }),
    );
    const totalsByPollId = Object.fromEntries(totalsEntries.map((e) => [e.id, e.total])) as Record<
      string,
      number
    >;
    const snapshot =
      payload?.snapshot ?? computeLandingOpenPollsSnapshot(openPolls, totalsByPollId, now);
    return {
      cards: shapeFrontpagePollCards(openPolls, totalsByPollId, FRONTPAGE_POLL_SHOW, now),
      snapshot: openPolls.length || payload?.snapshot ? snapshot : null,
      heroPoll: payload?.heroPoll ?? null,
      ok: true,
    };
  } catch (error) {
    console.error('[frontpage] polls failed', error);
    return { cards: [], snapshot: null, heroPoll: null, ok: false };
  }
}

/** Levende datasett for «Folkets forside» — ISR-vennlig (ingen `no-store` her). */
export async function fetchFrontpageData(now = new Date()): Promise<FrontpageData> {
  const loadFlags: FrontpageLoadFlags = {
    hero: true,
    voteringer: true,
    opinions: true,
    polls: true,
  };

  let hero: FrontpageHero | null = null;
  let secondarySaker: FrontpageSakCard[] = [];

  try {
    const [blogPosts, popularSaker] = await Promise.all([
      listPublishedBlogPosts(1).catch(() => [] as BlogPostPublic[]),
      getPopularSaker(8),
    ]);
    const topSak = popularSaker[0] ?? null;
    const latestBlog = blogPosts[0] ?? null;
    hero = pickFeaturedHero({ latestBlog, topSak, now: now.getTime() });
    const exclude = new Set(hero?.sakId ? [hero.sakId] : []);
    secondarySaker = buildSecondarySakCards(popularSaker, exclude);
  } catch (error) {
    console.error('[frontpage] hero failed', error);
    loadFlags.hero = false;
  }

  const [voteringResult, opinionsResult, pollsResult] = await Promise.all([
    loadVoteringStrip(now),
    listCitizenOpinions(FRONTPAGE_OPINION_POOL)
      .then((rows) => ({
        items: sortOpinionsByEngagement(rows)
          .slice(0, FRONTPAGE_OPINION_SHOW)
          .map(mapOpinionToFrontpageCard),
        ok: true,
      }))
      .catch((error) => {
        console.error('[frontpage] opinions failed', error);
        return { items: [] as FrontpageOpinionCard[], ok: false };
      }),
    loadOpenPollCards(now.getTime()),
  ]);

  if (!voteringResult.ok) loadFlags.voteringer = false;
  if (!opinionsResult.ok) loadFlags.opinions = false;
  if (!pollsResult.ok) loadFlags.polls = false;

  return {
    hero,
    secondarySaker,
    voteringer: voteringResult.items,
    opinions: opinionsResult.items,
    polls: pollsResult.cards,
    pollsSnapshot: pollsResult.snapshot,
    heroPoll: pollsResult.heroPoll,
    loadFlags,
  };
}

/** Hjelper for tester: utled voteringsdato fra detail_json uten DB. */
export function votedAtFromDetailJson(detail: StortingetSakDetail | null | undefined, now: Date): Date | null {
  return getLastPastVoteEventDate(detail, now);
}