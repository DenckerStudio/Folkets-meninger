import 'server-only';

import { listPublishedBlogPosts } from '@/lib/blog/service';
import { routes, PUBLIC_APP_URL } from '@/lib/routes';
import { getPollTotals } from '@/lib/polls/service';
import { getServiceSupabase } from '@/lib/supabase';
import { evaluateFreshness } from '@/lib/freshness/evaluate';
import { loadFreshnessFactsForStortingetIssue } from '@/lib/freshness/load-facts';
import { buildSomeMotorStortingetActivityCandidates } from '@/lib/admin/publishing-studio/some-motor/stortinget-activity-candidates';
import { readSomeMotorFreshnessConfig } from '@/lib/admin/publishing-studio/some-motor/config';
import type { BlogPostPick, PollPickRow, StortingPickRow } from '@/lib/admin/nyhetsbrev/select-content';
import type { NyhetsbrevWeekWindow } from '@/lib/admin/nyhetsbrev/window';
import { loadNyhetsbrevWeekStats } from '@/lib/admin/nyhetsbrev/weekly-stats';
import type { NyhetsbrevWeekStats } from '@/lib/admin/nyhetsbrev/types';

const STALE_DAYS = 90;

export async function loadNyhetsbrevBlogPicks(window: NyhetsbrevWeekWindow): Promise<BlogPostPick[]> {
  const posts = await listPublishedBlogPosts(40).catch(() => []);
  return posts
    .map((post) => ({
      id: post.slug,
      slug: post.slug,
      title: post.title,
      publishedAtIso: post.published_at ?? post.updated_at ?? new Date(0).toISOString(),
      url: `${PUBLIC_APP_URL}${routes.bloggPost(post.slug)}`,
    }))
    .filter((post) => {
      const published = new Date(post.publishedAtIso);
      return (
        !Number.isNaN(published.getTime()) &&
        published.getTime() >= window.start.getTime() &&
        published.getTime() <= window.end.getTime()
      );
    });
}

export async function loadNyhetsbrevPollPicks(window: NyhetsbrevWeekWindow): Promise<PollPickRow[]> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return [];
  const service = getServiceSupabase();
  const { data } = await service
    .from('polls')
    .select('id, title, status, created_at, stortinget_issue_id, track')
    .in('status', ['open', 'closed'])
    .order('created_at', { ascending: false })
    .limit(40);

  const rows = data ?? [];
  const out: PollPickRow[] = [];
  for (const row of rows) {
    const id = String(row.id);
    const pollId = id;
    const issueId =
      typeof row.stortinget_issue_id === 'string' ? row.stortinget_issue_id.trim() : null;
    const url = issueId
      ? `${PUBLIC_APP_URL}${routes.sak(issueId)}`
      : `${PUBLIC_APP_URL}${routes.avstemninger}`;
    const totals = await getPollTotals(pollId).catch(() => null);
    const total = totals?.total ?? 0;
    const ja = totals?.ja ?? 0;
    const nei = totals?.nei ?? 0;
    const blank = totals?.blank ?? 0;
    out.push({
      id,
      title: String(row.title ?? 'Avstemning').trim() || 'Avstemning',
      status: String(row.status ?? ''),
      createdAtIso: String(row.created_at ?? ''),
      issueId,
      url,
      totalVotes: total,
      jaPercent: total > 0 ? Math.round((ja / total) * 100) : null,
      neiPercent: total > 0 ? Math.round((nei / total) * 100) : null,
      blankPercent: total > 0 ? Math.round((blank / total) * 100) : null,
    });
  }
  void window;
  return out;
}

async function isIssueStale(issueId: string, now: Date): Promise<boolean> {
  const facts = await loadFreshnessFactsForStortingetIssue(issueId);
  const decision = evaluateFreshness(facts, now, { staleDays: STALE_DAYS, recentDays: 14 });
  return decision.reason === 'stale_no_exception';
}

export async function loadNyhetsbrevStortingPicks(now: Date): Promise<StortingPickRow[]> {
  const config = readSomeMotorFreshnessConfig();
  const candidates = await buildSomeMotorStortingetActivityCandidates(now, config);
  const out: StortingPickRow[] = [];

  for (const candidate of candidates) {
    const issueId = candidate.issueId ?? candidate.relatedId;
    if (!issueId) continue;
    if (await isIssueStale(issueId, now)) continue;
    const verifiedDates = Array.isArray(candidate.factReceipt.verifiedDates)
      ? candidate.factReceipt.verifiedDates
      : [];
    const firstDate = verifiedDates[0];
    const firstValue = typeof firstDate?.value === 'string' ? firstDate.value : '';
    const activityAtIso = firstValue.includes('T')
      ? firstValue
      : `${firstValue || now.toISOString().slice(0, 10)}T12:00:00.000Z`;
    const milestone = candidate.sakMilestone ?? '';
    const importanceScore =
      milestone.startsWith('vote:') ? 100 : milestone.startsWith('soon:') ? 80 : 50;
    const firstSource = Array.isArray(candidate.factReceipt.sources)
      ? candidate.factReceipt.sources[0]
      : null;
    const reason =
      (typeof firstDate?.label === 'string' ? firstDate.label : null) ??
      (typeof firstSource?.label === 'string' ? firstSource.label : null) ??
      'Aktivitet på Stortinget';
    out.push({
      issueId,
      title: candidate.relatedTitle?.trim() || `Sak ${issueId}`,
      url: candidate.canonicalUrl,
      reasonLabel: reason,
      activityAtIso,
      importanceScore,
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