import 'server-only';

import { listPublishedBlogPosts } from '@/lib/blog/service';
import { routes, PUBLIC_APP_URL } from '@/lib/routes';
import { parsePollTotals } from '@/lib/polls/service';
import { getServiceSupabase } from '@/lib/supabase';
import { logPostgrestError } from '@/lib/admin/postgrest-error';
import { evaluateFreshness } from '@/lib/freshness/evaluate';
import { loadFreshnessFactsForStortingetIssue } from '@/lib/freshness/load-facts';
import type { BlogPostPick, PollPickRow, StortingPickRow } from '@/lib/admin/nyhetsbrev/select-content';
import type { NyhetsbrevWeekWindow } from '@/lib/admin/nyhetsbrev/window';
import { loadNyhetsbrevWeekStats } from '@/lib/admin/nyhetsbrev/weekly-stats';
import type { NyhetsbrevWeekStats } from '@/lib/admin/nyhetsbrev/types';
import { NyhetsbrevSourceLoadError } from '@/lib/admin/nyhetsbrev/load-errors';
import { filterRecentlyVotedFromSaksgang } from '@/lib/weekly-overview';
import type { StortingetSakDetail } from '@/lib/stortinget';
import { formatNorwegianDateForDisplay } from '@/lib/format/date';
import { formatStortingVoteTeaser } from '@/lib/admin/nyhetsbrev/storting-vote-teaser';

const STALE_DAYS = 90;

async function getPollTotalsForNyhetsbrev(pollId: string): Promise<ReturnType<typeof parsePollTotals>> {
  const service = getServiceSupabase();
  const { data, error } = await service.rpc('get_poll_totals', { p_poll_id: pollId });
  if (error) {
    logPostgrestError('[admin/nyhetsbrev] get_poll_totals', error);
    throw new NyhetsbrevSourceLoadError(
      `Kunne ikke hente stemmetall for avstemning ${pollId.slice(0, 8)}….`,
    );
  }
  return parsePollTotals(data);
}

export async function loadNyhetsbrevBlogPicks(window: NyhetsbrevWeekWindow): Promise<BlogPostPick[]> {
  let posts: Awaited<ReturnType<typeof listPublishedBlogPosts>>;
  try {
    posts = await listPublishedBlogPosts(80);
  } catch {
    throw new NyhetsbrevSourceLoadError('Kunne ikke hente blogginnlegg fra CMS.');
  }

  return posts
    .map((post) => ({
      id: post.slug,
      slug: post.slug,
      title: post.title,
      publishedAtIso: post.published_at ?? post.updated_at ?? '',
      url: `${PUBLIC_APP_URL}${routes.bloggPost(post.slug)}`,
    }))
    .filter((post) => {
      if (!post.publishedAtIso) return false;
      const published = new Date(post.publishedAtIso);
      return (
        !Number.isNaN(published.getTime()) &&
        published.getTime() >= window.start.getTime() &&
        published.getTime() <= window.end.getTime()
      );
    });
}

async function loadPollIdsWithVotesInWindow(window: NyhetsbrevWeekWindow): Promise<Set<string>> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('poll_votes')
    .select('poll_id')
    .gte('created_at', window.start.toISOString())
    .lte('created_at', window.end.toISOString())
    .limit(5000);
  if (error) {
    logPostgrestError('[admin/nyhetsbrev] poll_votes window', error);
    throw new NyhetsbrevSourceLoadError('Kunne ikke hente avstemninger med aktivitet i perioden.');
  }
  return new Set((data ?? []).map((row) => String(row.poll_id)));
}

export async function loadNyhetsbrevPollPicks(window: NyhetsbrevWeekWindow): Promise<PollPickRow[]> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    throw new NyhetsbrevSourceLoadError('Supabase service role mangler.');
  }
  const service = getServiceSupabase();
  const votesInWindow = await loadPollIdsWithVotesInWindow(window);

  const [createdRes, openRes] = await Promise.all([
    service
      .from('polls')
      .select('id, title, status, created_at, stortinget_issue_id, track')
      .in('status', ['open', 'closed'])
      .gte('created_at', window.start.toISOString())
      .lte('created_at', window.end.toISOString()),
    service
      .from('polls')
      .select('id, title, status, created_at, stortinget_issue_id, track')
      .eq('status', 'open')
      .order('created_at', { ascending: false })
      .limit(120),
  ]);

  if (createdRes.error || openRes.error) {
    logPostgrestError('[admin/nyhetsbrev] polls query', createdRes.error ?? openRes.error);
    throw new NyhetsbrevSourceLoadError('Kunne ikke hente avstemninger.');
  }

  type PollRow = NonNullable<typeof createdRes.data>[number];
  const byId = new Map<string, PollRow>();
  for (const row of [...(createdRes.data ?? []), ...(openRes.data ?? [])]) {
    byId.set(String(row.id), row);
  }

  const out: PollPickRow[] = [];
  for (const row of byId.values()) {
    const id = String(row.id);
    const createdAtIso = String(row.created_at ?? '');
    const created = new Date(createdAtIso);
    const createdInWindow =
      !Number.isNaN(created.getTime()) &&
      created.getTime() >= window.start.getTime() &&
      created.getTime() <= window.end.getTime();
    const hadVotesInWindow = votesInWindow.has(id);
    if (!createdInWindow && !hadVotesInWindow) continue;

    const issueId =
      typeof row.stortinget_issue_id === 'string' ? row.stortinget_issue_id.trim() : null;
    const url = issueId
      ? `${PUBLIC_APP_URL}${routes.sak(issueId)}`
      : `${PUBLIC_APP_URL}${routes.avstemninger}`;

    const totals = await getPollTotalsForNyhetsbrev(id);
    const total = totals.total;
    const ja = totals.ja;
    const nei = totals.nei;
    const blank = totals.blank;

    out.push({
      id,
      title: String(row.title ?? 'Avstemning').trim() || 'Avstemning',
      status: String(row.status ?? ''),
      createdAtIso,
      issueId,
      url,
      totalVotes: total,
      jaPercent: total > 0 ? Math.round((ja / total) * 100) : null,
      neiPercent: total > 0 ? Math.round((nei / total) * 100) : null,
      blankPercent: total > 0 ? Math.round((blank / total) * 100) : null,
      votesInWindow: hadVotesInWindow,
    });
  }

  return out;
}

async function isIssueStale(issueId: string, now: Date): Promise<boolean> {
  const facts = await loadFreshnessFactsForStortingetIssue(issueId);
  const decision = evaluateFreshness(facts, now, { staleDays: STALE_DAYS, recentDays: 14 });
  return decision.reason === 'stale_no_exception';
}

export async function loadNyhetsbrevStortingPicks(
  window: NyhetsbrevWeekWindow,
  now: Date,
): Promise<StortingPickRow[]> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    throw new NyhetsbrevSourceLoadError('Supabase service role mangler.');
  }

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('stortinget_issues')
    .select('id, title, detail_json')
    .eq('ferdigbehandlet', true)
    .not('detail_json', 'is', null)
    .order('last_updated_at', { ascending: false, nullsFirst: false })
    .limit(200);

  if (error) {
    logPostgrestError('[admin/nyhetsbrev] stortinget issues', error);
    throw new NyhetsbrevSourceLoadError('Kunne ikke hente Storting-saker.');
  }

  const issueRows = (data ?? []) as Array<{
    id: string;
    title: string | null;
    detail_json: unknown;
  }>;
  const voted = filterRecentlyVotedFromSaksgang(issueRows, {
    pastStart: window.start,
    now: window.end,
  });
  const issueById = new Map(issueRows.map((row) => [String(row.id), row]));

  const out: StortingPickRow[] = [];
  for (const row of voted) {
    if (await isIssueStale(row.id, now)) continue;
    const detail = issueById.get(row.id)?.detail_json as StortingetSakDetail | null | undefined;
    const voteTeaser = formatStortingVoteTeaser(detail);
    if (!voteTeaser) continue;

    const activityAtIso = row.votedAt.toISOString();
    out.push({
      issueId: row.id,
      title: row.title?.trim() || `Sak ${row.id}`,
      url: `${PUBLIC_APP_URL}${routes.sak(row.id)}`,
      reasonLabel: `${formatNorwegianDateForDisplay(activityAtIso)}: ${voteTeaser}`,
      activityAtIso,
      importanceScore: 100,
    });
  }

  return out;
}

export async function loadNyhetsbrevStats(window: NyhetsbrevWeekWindow): Promise<NyhetsbrevWeekStats> {
  const counts = await loadNyhetsbrevWeekStats(
    window.start.toISOString(),
    window.end.toISOString(),
  );
  return {
    ...counts,
    windowStartIso: window.start.toISOString(),
    windowEndIso: window.end.toISOString(),
  };
}