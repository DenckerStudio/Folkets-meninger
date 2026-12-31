import 'server-only';

import { validateOrdVsHandlingForm } from '@/lib/admin/ord-vs-handling/validation';
import { listOrdVsHandlingDraftsForAdmin } from '@/lib/admin/ord-vs-handling/service';
import {
  fetchRybbitTopPages,
  readRybbitAdminClientConfigFromEnv,
} from '@/lib/admin/analytics/rybbit-admin-client.shared';
import { collectOpenHearings } from '@/lib/chat/stortinget-tools';
import { pickHearingsForWeeklyNewsletter } from '@/lib/admin/publishing-studio/weekly-newsletter/hearing-pick';
import { buildWeeklySearchWhySummary } from '@/lib/admin/publishing-studio/weekly-newsletter/why-insight';
import type { WeeklyNewsletterSources } from '@/lib/admin/publishing-studio/weekly-newsletter/types';
import { buildWeeklyOverviewWindow } from '@/lib/weekly-overview';
import { buildWeeklyOverview } from '@/lib/weekly-overview';
import { PUBLIC_APP_URL, routes } from '@/lib/routes';
import { listTopSearchQueriesSince } from '@/lib/search/search-query-log.server';
import { findPublicPollForIssue, getPollTotals } from '@/lib/polls/service';
import { MIN_PUBLIC_AGGREGATE_N } from '@/lib/public-aggregate/constants';
import { PUBLIC_STATS_DISCLAIMER } from '@/lib/government-stats/snapshot';
import { fallbackInsightLabel } from '@/lib/admin/editorial-insight/resolve-page-title-fallback';

export async function loadWeeklyNewsletterSources(now = new Date()): Promise<WeeklyNewsletterSources> {
  const window = buildWeeklyOverviewWindow(now);
  const overview = await buildWeeklyOverview({ now }).catch(() => null);

  const ukensSak = overview?.votingSoon[0]
    ? {
        issueId: overview.votingSoon[0].issueId,
        title: overview.votingSoon[0].title,
        href: `${PUBLIC_APP_URL}${overview.votingSoon[0].href}`,
        daysLeftLabel: overview.votingSoon[0].daysLeftLabel,
      }
    : null;

  const rybbitConfig = readRybbitAdminClientConfigFromEnv();
  const rybbitPages =
    rybbitConfig ? await fetchRybbitTopPages(rybbitConfig, 7).catch(() => null) : null;
  const topPages =
    rybbitPages?.slice(0, 3).map((row) => ({
      path: row.path,
      label: fallbackInsightLabel(row.path) ?? row.path,
      views: row.pageviews,
    })) ?? [];

  const sinceIso = window.pastStart.toISOString();
  const topSearches = (await listTopSearchQueriesSince(sinceIso, 10)).slice(0, 3);
  const why = await buildWeeklySearchWhySummary({ topPages, topSearches });

  let ordVsHandling: WeeklyNewsletterSources['ordVsHandling'] = null;
  const { drafts: ordDrafts } = await listOrdVsHandlingDraftsForAdmin();
  for (const draft of ordDrafts) {
    if (draft.workflowStatus === 'avvist') continue;
    const validation = validateOrdVsHandlingForm(draft.formPayload);
    if (!validation.ok) continue;
    const payload = draft.formPayload;
    ordVsHandling = {
      title: draft.workingTitle,
      statementDate: payload.statement.date,
      statementSummary: payload.statement.summary,
      sourceUrl: payload.statement.primarySourceUrl,
      voteDate: payload.stortingetVote.date,
      issueId: payload.stortingetVote.issueId,
    };
    break;
  }

  let folkMener: WeeklyNewsletterSources['folkMener'] = null;
  const folkIssueId = ukensSak?.issueId ?? overview?.votedRecently[0]?.issueId ?? null;
  if (folkIssueId) {
    const poll = await findPublicPollForIssue(folkIssueId).catch(() => null);
    if (poll) {
      const totals = await getPollTotals(poll.id).catch(() => null);
      const total = totals?.total ?? 0;
      if (totals && total >= MIN_PUBLIC_AGGREGATE_N && totals.ja + totals.nei + totals.blank === total) {
        const ja = totals?.ja ?? 0;
        const nei = totals?.nei ?? 0;
        const blank = totals?.blank ?? 0;
        folkMener = {
          issueId: folkIssueId,
          title: ukensSak?.title ?? overview?.votedRecently[0]?.title ?? `Sak ${folkIssueId}`,
          href: `${PUBLIC_APP_URL}${routes.sak(folkIssueId)}`,
          jaPercent: total > 0 ? Math.round((ja / total) * 100) : null,
          neiPercent: total > 0 ? Math.round((nei / total) * 100) : null,
          blankPercent: total > 0 ? Math.round((blank / total) * 100) : null,
          totalVotes: total,
          disclaimer: PUBLIC_STATS_DISCLAIMER,
        };
      }
    }
  }

  const openHearings = await collectOpenHearings(24).catch(() => ({ hearings: [], summary: null }));
  const hearings = pickHearingsForWeeklyNewsletter(openHearings.hearings, 2);

  return {
    generatedAt: now.toISOString(),
    windowLabel: window.label,
    ukensSak,
    searchInsight: {
      topPages,
      topSearches,
      whySummary: why.text,
      whySource: why.source,
    },
    ordVsHandling,
    folkMener,
    hearings,
  };
}