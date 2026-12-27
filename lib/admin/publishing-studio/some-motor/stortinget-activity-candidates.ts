import 'server-only';

import type { SomeMotorFreshnessConfig } from '@/lib/admin/publishing-studio/some-motor/config';
import { buildCorpusMapForIssueIds } from '@/lib/admin/publishing-studio/some-motor/issue-corpus';
import { formatSakMilestone, formatMilestoneLabel } from '@/lib/admin/publishing-studio/some-motor/sak-milestone';
import type { SomeMotorCandidate } from '@/lib/admin/publishing-studio/some-motor/types';
import { PUBLIC_APP_URL, routes } from '@/lib/routes';
import { getServiceSupabase } from '@/lib/supabase';
import {
  filterRecentlyVotedFromSaksgang,
  filterSummariesUpdatedInWindow,
  filterVotingSoonIssues,
} from '@/lib/weekly-overview';
import {
  calendarDayKeyFromStoredValue,
  formatCalendarDayKeyNb,
  formatNorwegianDateForDisplay,
  formatNorwegianDateTimeForDisplay,
} from '@/lib/format/date';

type ActivityPick = {
  issueId: string;
  title: string;
  milestone: string;
  activityAt: string;
  reasonLabel: string;
};

export async function buildSomeMotorStortingetActivityCandidates(
  now = new Date(),
  config: SomeMotorFreshnessConfig,
): Promise<SomeMotorCandidate[]> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return [];

  const lookbackDays = config.stortingetLookbackDays;
  const limit = config.stortingetCandidateLimit;
  const pastStart = new Date(now);
  pastStart.setDate(pastStart.getDate() - lookbackDays);
  const futureEnd = new Date(now);
  futureEnd.setDate(futureEnd.getDate() + Math.min(lookbackDays, 14));

  const window = { now, pastStart, futureEnd };

  const service = getServiceSupabase();
  const picks = new Map<string, ActivityPick>();

  function addPick(pick: ActivityPick) {
    const existing = picks.get(pick.issueId);
    if (!existing || Date.parse(pick.activityAt) > Date.parse(existing.activityAt)) {
      picks.set(pick.issueId, pick);
    }
  }

  const [soonRes, votedRes, hearingRes, summaryRes] = await Promise.all([
    service
      .from('stortinget_issues')
      .select('id, title, voting_closes_at, ferdigbehandlet')
      .eq('ferdigbehandlet', false)
      .not('voting_closes_at', 'is', null)
      .gte('voting_closes_at', now.toISOString())
      .lte('voting_closes_at', futureEnd.toISOString())
      .order('voting_closes_at', { ascending: true })
      .limit(40),
    service
      .from('stortinget_issues')
      .select('id, title, detail_json')
      .eq('ferdigbehandlet', true)
      .not('detail_json', 'is', null)
      .order('last_updated_at', { ascending: false, nullsFirst: false })
      .limit(160),
    service
      .from('stortinget_hearings')
      .select('id, related_issue_ids, innspillsfrist, tittel, tema')
      .not('innspillsfrist', 'is', null)
      .gte('innspillsfrist', now.toISOString().slice(0, 10))
      .lte('innspillsfrist', futureEnd.toISOString().slice(0, 10))
      .order('innspillsfrist', { ascending: true })
      .limit(40),
    service
      .from('issue_ai_summaries')
      .select('stortinget_issue_id, updated_at')
      .gte('updated_at', pastStart.toISOString())
      .lte('updated_at', now.toISOString())
      .order('updated_at', { ascending: false })
      .limit(24),
  ]);

  for (const row of filterVotingSoonIssues(
    (soonRes.data ?? []) as Parameters<typeof filterVotingSoonIssues>[0],
    window,
  )) {
    const id = String(row.id);
    const closes = row.voting_closes_at ?? now.toISOString();
    const day = closes.slice(0, 10);
    addPick({
      issueId: id,
      title: row.title?.trim() || `Sak ${id}`,
      milestone: formatSakMilestone('soon', day),
      activityAt: closes,
      reasonLabel: `Votering planlagt (${formatNorwegianDateForDisplay(closes)})`,
    });
  }

  for (const row of filterRecentlyVotedFromSaksgang(
    (votedRes.data ?? []) as Array<{ id: string; title: string | null; detail_json: unknown }>,
    window,
  )) {
    const day = row.votedAt.toISOString().slice(0, 10);
    addPick({
      issueId: row.id,
      title: row.title?.trim() || `Sak ${row.id}`,
      milestone: formatSakMilestone('vote', day),
      activityAt: row.votedAt.toISOString(),
      reasonLabel: `Nylig votering (${formatNorwegianDateForDisplay(row.votedAt)})`,
    });
  }

  for (const row of hearingRes.data ?? []) {
    const frist =
      typeof row.innspillsfrist === 'string' ? row.innspillsfrist.trim().slice(0, 10) : '';
    const related = Array.isArray(row.related_issue_ids) ? row.related_issue_ids : [];
    const issueId = typeof related[0] === 'string' ? related[0].trim() : '';
    if (!frist || !issueId) continue;
    const title =
      typeof row.tittel === 'string' && row.tittel.trim()
        ? row.tittel.trim()
        : typeof row.tema === 'string' && row.tema.trim()
          ? row.tema.trim()
          : `Sak ${issueId}`;
    addPick({
      issueId,
      title,
      milestone: formatSakMilestone('hearing', frist),
      activityAt: `${frist}T12:00:00.000Z`,
      reasonLabel: `Høringsfrist ${formatCalendarDayKeyNb(frist)}`,
    });
  }

  let summaryMapped: Array<{ issueId: string; title: string; updatedAt: string }> = [];
  if (summaryRes.data?.length) {
    const issueIds = summaryRes.data.map((row) => String(row.stortinget_issue_id));
    const { data: issueRows } = await service
      .from('stortinget_issues')
      .select('id, title')
      .in('id', issueIds);
    const titleById = new Map(
      (issueRows ?? []).map((row) => [String(row.id), String(row.title ?? '').trim()]),
    );
    summaryMapped = summaryRes.data.map((row) => {
      const issueId = String(row.stortinget_issue_id);
      return {
        issueId,
        title: titleById.get(issueId) || `Sak ${issueId}`,
        updatedAt: String(row.updated_at),
      };
    });
  }
  for (const row of filterSummariesUpdatedInWindow(summaryMapped, window).slice(0, 12)) {
    const day = row.updatedAt.slice(0, 10);
    addPick({
      issueId: row.issueId,
      title: row.title,
      milestone: formatSakMilestone('summary', day),
      activityAt: row.updatedAt,
      reasonLabel: `Nytt sakssammendrag (${formatNorwegianDateTimeForDisplay(row.updatedAt)})`,
    });
  }

  const sorted = [...picks.values()]
    .sort((a, b) => Date.parse(b.activityAt) - Date.parse(a.activityAt))
    .slice(0, limit);

  if (!sorted.length) return [];

  const corpusById = await buildCorpusMapForIssueIds(sorted.map((p) => p.issueId));
  const out: SomeMotorCandidate[] = [];

  for (const pick of sorted) {
    const enriched = corpusById.get(pick.issueId);
    if (!enriched) continue;
    const url = `${PUBLIC_APP_URL}${routes.sak(pick.issueId)}`;
    const milestoneLabel = formatMilestoneLabel(pick.milestone);

    out.push({
      fingerprint: `sak:${pick.issueId}:${pick.milestone}`,
      autoSourceKind: 'stortinget_activity',
      relatedKind: 'sak',
      relatedId: pick.issueId,
      relatedTitle: enriched.title,
      canonicalUrl: url,
      sourceCorpus: `${pick.reasonLabel}\n${milestoneLabel}\n${enriched.corpus}`,
      suggestedBody: enriched.suggestedLead,
      factReceipt: {
        sources: [{ label: 'Stortinget / stortinget_issues', url }],
        verifiedDates: [
          {
            label: pick.reasonLabel,
            value:
              calendarDayKeyFromStoredValue(pick.activityAt) ??
              pick.activityAt.slice(0, 10),
            source: pick.milestone,
          },
        ],
        sakMilestone: pick.milestone,
      },
      issueId: pick.issueId,
      sakMilestone: pick.milestone,
    });
  }

  return out;
}