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
import { formatDateNb, fetchStortingetHoringer, getHoringTitle, getHoringInnspillDeadline, isHoringOpen, type StortingetHoring } from '@/lib/stortinget-horinger';
import { formatPollDeadline } from '@/lib/format/date';
import { publicAggregateMeetsThreshold } from '@/lib/public-aggregate/threshold';
import { fetchSakVoteringer, pickPrimaryVotering, sakVoteringTimeMs } from '@/lib/stortinget-voteringer';
import { filterRecentlyVotedFromSaksgang } from '@/lib/weekly-overview';

const FRONTPAGE_VOTERING_LOOKBACK_MS = 60 * 24 * 60 * 60 * 1000;
const FRONTPAGE_VOTERING_CANDIDATE_LIMIT = 14;
const FRONTPAGE_VOTERING_STRIP_LIMIT = 8;
const FRONTPAGE_OPINION_POOL = 16;
const FRONTPAGE_OPINION_SHOW = 4;
const FRONTPAGE_POLL_SHOW = 3;
const FRONTPAGE_SECONDARY_SAKER_LIMIT = 3;
const FRONTPAGE_HEARING_LIMIT = 4;
const FRONTPAGE_ANALYSIS_LIMIT = 3;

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
  voteId: number;
  caseTitle: string;
  voteTopic: string;
  href: string;
  outcomeLabel: 'Vedtatt' | 'Forkastet';
  antallFor: number;
  antallMot: number;
  votedAtLabel: string;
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

export type FrontpageHearingCard = {
  id: string;
  title: string;
  committee: string | null;
  href: string;
  deadlineLabel: string;
};

export type FrontpageAnalysisCard = {
  title: string;
  href: string;
  excerpt: string;
  dateLabel: string;
  category: string | null;
};

export type FrontpagePollCard = {
  id: string;
  title: string;
  href: string;
  deadlineLabel: string | null;
  closed: boolean;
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
  hearings: FrontpageHearingCard[];
  analyses: FrontpageAnalysisCard[];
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
    if (input.latestBlog.title.trim() && publishedMs <= now && now - publishedMs <= FRONTPAGE_EDITORIAL_MAX_AGE_MS) {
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
    if (excludeIds.has(sak.id) || !sak.id || !sak.title.trim() || cards.some((card) => card.id === sak.id)) continue;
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
  const detail = readFrontpageRecordedVote(issue.id, primary);
  if (!detail || !issue.title?.trim()) return null;

  // A case can contain many votes on individual amendments, sections and the law as a whole.
  // Keep the official vote topic separate from the case title; the outcome applies only to this vote.
  return {
    issueId: issue.id,
    voteId: primary.votering_id,
    caseTitle: issue.title.trim(),
    voteTopic: detail.topic,
    href: routes.sak(issue.id),
    outcomeLabel: primary.vedtatt ? 'Vedtatt' : 'Forkastet',
    antallFor: detail.antallFor,
    antallMot: detail.antallMot,
    votedAtLabel: formatDateNb(new Date(detail.votedAtMs)),
  };
}

function readFrontpageRecordedVote(issueId: string, vote: SakVotering) {
  if (!Number.isSafeInteger(vote.votering_id) || vote.votering_id <= 0 ||
      (vote.sak_id != null && String(vote.sak_id) !== issueId) ||
      typeof vote.vedtatt !== 'boolean') return null;
  const topic = typeof vote.votering_tema === 'string' ? vote.votering_tema.trim() : '';
  if (!topic || !/[a-zæøå0-9]/i.test(topic)) return null;
  const antallFor = vote.antall_for;
  const antallMot = vote.antall_mot;
  if (typeof antallFor !== 'number' || typeof antallMot !== 'number' ||
      !Number.isSafeInteger(antallFor) || !Number.isSafeInteger(antallMot) ||
      antallFor < 0 || antallMot < 0 || antallFor + antallMot <= 0) return null;
  // The selected recorded vote's timestamp is authoritative, not another event on the case.
  const votedAtMs = sakVoteringTimeMs(vote);
  if (votedAtMs == null) return null;
  return { topic, antallFor, antallMot, votedAtMs };
}

export function selectFrontpageRecordedVote(issueId: string, list: SakVotering[], now: Date): SakVotering | null {
  const until = now.getTime();
  const from = until - FRONTPAGE_VOTERING_LOOKBACK_MS;
  return pickPrimaryVotering(list.filter((vote) => {
    const detail = readFrontpageRecordedVote(issueId, vote);
    return detail != null && detail.votedAtMs >= from && detail.votedAtMs <= until;
  }));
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
    closed: false,
    totalVotes: typeof total === 'number' && publicAggregateMeetsThreshold(total) ? total : null,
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

/** Public closed polls only. Do not treat a scheduled or malformed open poll as closed. */
export function shapeClosedPollCards(polls: PollRecord[], now = Date.now()): FrontpagePollCard[] {
  return polls
    .filter((poll) => poll.track === 'stortinget' &&
      (poll.status === 'closed' || (poll.status === 'open' && !!poll.closesAt &&
        Date.parse(poll.closesAt) <= now && (!poll.opensAt || Date.parse(poll.opensAt) <= now))))
    .filter((poll) => poll.title.trim())
    .slice(0, FRONTPAGE_POLL_SHOW)
    .map((poll) => ({
      ...mapOpenPollToFrontpageCard(poll, {}, now),
      closed: true,
      deadlineLabel: poll.closesAt ? formatPollDeadline(poll.closesAt) : null,
    }));
}

export function shapeFrontpageHearingCards(hearings: StortingetHoring[], now: Date): FrontpageHearingCard[] {
  const seen = new Set<string>();
  return hearings.flatMap((hearing) => {
    // Only confirmed active hearings with a valid, future deadline; don't infer openness.
    const id = String(hearing.id).trim();
    const deadline = getHoringInnspillDeadline(hearing);
    const title = getHoringTitle(hearing).trim();
    if (!/^\d+$/.test(id) || hearing.horing_status !== 'Aktiv' || !isHoringOpen(hearing, now) ||
        !deadline || deadline <= now || title === 'Høring uten tittel' || !title) return [];
    return [{ id, title, committee: hearing.komite?.navn?.trim() || null,
      deadline, deadlineLabel: formatPollDeadline(deadline.toISOString()) || formatDateNb(deadline),
      href: routes.horing(id) }];
  }).sort((a, b) => a.deadline.getTime() - b.deadline.getTime() || a.id.localeCompare(b.id))
    .filter(({ id }) => {
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    })
    .slice(0, FRONTPAGE_HEARING_LIMIT)
    .map(({ id, title, committee, deadlineLabel, href }) => ({ id, title, committee, deadlineLabel, href }));
}

/** Recent published articles, distinct from any featured analysis, dated to avoid implying freshness. */
export function shapeFrontpageAnalysisCards(posts: BlogPostPublic[], hero: FrontpageHero | null, now: Date): FrontpageAnalysisCard[] {
  const seen = new Set<string>(hero ? [hero.href] : []);
  const cards: FrontpageAnalysisCard[] = [];
  for (const post of posts) {
    const published = new Date(post.published_at ?? '');
    if (!post.slug || !post.title.trim() || !Number.isFinite(published.getTime()) || published > now) continue;
    const href = routes.bloggPost(post.slug);
    if (seen.has(href)) continue;
    seen.add(href);
    cards.push({ title: post.title.trim(), href, excerpt: truncateText(post.excerpt || '', 150),
      dateLabel: formatDateNb(published), category: post.category_name || null });
    if (cards.length >= FRONTPAGE_ANALYSIS_LIMIT) break;
  }
  return cards;
}

async function loadHearingCards(now: Date) {
  try {
    return shapeFrontpageHearingCards(await fetchStortingetHoringer(), now);
  } catch (error) {
    console.error('[frontpage] hearings failed', error);
    return [];
  }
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

async function loadPrimaryVotering(issueId: string, now: Date): Promise<SakVotering | null> {
  const list = await fetchSakVoteringer(issueId);
  return selectFrontpageRecordedVote(issueId, list, now);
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
    rows.map(async (row) => [row.id, await loadPrimaryVotering(row.id, now)] as const),
  );
  const byIssueId = Object.fromEntries(pairs) as Record<string, SakVotering | null>;
  return {
    items: shapeVoteringStripItems(
      [...rows].sort((a, b) =>
        (sakVoteringTimeMs(byIssueId[b.id] ?? { votering_id: 0 }) ?? 0) -
        (sakVoteringTimeMs(byIssueId[a.id] ?? { votering_id: 0 }) ?? 0)),
      byIssueId,
    ),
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
    const openPolls = polls.filter((poll) => poll.track === 'stortinget' && !!poll.title.trim() &&
      (!poll.opensAt || Number.isFinite(Date.parse(poll.opensAt))) &&
      (!poll.closesAt || Number.isFinite(Date.parse(poll.closesAt))) && isPollVotingOpen(poll, now));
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
    const snapshot = computeLandingOpenPollsSnapshot(openPolls, totalsByPollId, now);
    return {
      cards: openPolls.length ? shapeFrontpagePollCards(openPolls, totalsByPollId, FRONTPAGE_POLL_SHOW, now)
        : shapeClosedPollCards(polls, now),
      snapshot: openPolls.length ? snapshot : null,
      heroPoll: payload?.heroPoll && openPolls.some((poll) => poll.id === payload.heroPoll?.pollId) ? payload.heroPoll : null,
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

  const [blogPosts, popularSaker, hearings, voteringResult, opinionsResult, pollsResult] = await Promise.all([
    listPublishedBlogPosts(FRONTPAGE_ANALYSIS_LIMIT + 1).catch(() => [] as BlogPostPublic[]),
    getPopularSaker(8).catch(() => [] as SakListItem[]),
    loadHearingCards(now),
    loadVoteringStrip(now),
    listCitizenOpinions(FRONTPAGE_OPINION_POOL)
      .then((rows) => ({
        items: sortOpinionsByEngagement(rows.filter((row) => row.id && row.title.trim() && row.body.trim()))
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

  const topSak = popularSaker.find((sak) => sak.id && sak.title.trim()) ?? null;
  const latestBlog = blogPosts.find((post) => post.slug && post.title.trim() &&
    Date.parse(post.published_at ?? '') <= now.getTime()) ?? null;
  const hero = pickFeaturedHero({ latestBlog, topSak, now: now.getTime() });
  const exclude = new Set(hero?.sakId ? [hero.sakId] : []);
  const secondarySaker = buildSecondarySakCards(popularSaker, exclude);
  const analyses = shapeFrontpageAnalysisCards(blogPosts, hero, now);
  if (!hero) loadFlags.hero = false;


  if (!voteringResult.ok) loadFlags.voteringer = false;
  if (!opinionsResult.ok) loadFlags.opinions = false;
  if (!pollsResult.ok) loadFlags.polls = false;

  return {
    hero,
    secondarySaker,
    hearings,
    analyses,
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