import 'server-only';

import type { SomeMotorFreshnessConfig } from '@/lib/admin/publishing-studio/some-motor/config';
import { buildCorpusMapForIssueIds } from '@/lib/admin/publishing-studio/some-motor/issue-corpus';
import type { SomeMotorCandidate } from '@/lib/admin/publishing-studio/some-motor/types';
import { PUBLIC_APP_URL, routes } from '@/lib/routes';
import { getServiceSupabase } from '@/lib/supabase';
import {
  filterRecentlyVotedFromSaksgang,
  filterVotingSoonIssues,
} from '@/lib/weekly-overview';
import { formatDateNb } from '@/lib/stortinget-horinger';

type ActivityPick = {
  issueId: string;
  title: string;
  reason: 'recent_vote' | 'voting_soon' | 'recent_sync';
  activityAt: string;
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

  const [soonRes, votedRes, syncedRes] = await Promise.all([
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
      .from('stortinget_issues')
      .select('id, title, last_updated_at')
      .gte('last_updated_at', pastStart.toISOString())
      .order('last_updated_at', { ascending: false })
      .limit(40),
  ]);

  for (const row of filterVotingSoonIssues((soonRes.data ?? []) as Parameters<typeof filterVotingSoonIssues>[0], window)) {
    const id = String(row.id);
    const title = row.title?.trim() || `Sak ${id}`;
    const closes = row.voting_closes_at ?? now.toISOString();
    addPick({
      issueId: id,
      title,
      reason: 'voting_soon',
      activityAt: closes,
    });
  }

  for (const row of filterRecentlyVotedFromSaksgang(
    (votedRes.data ?? []) as Array<{ id: string; title: string | null; detail_json: unknown }>,
    window,
  )) {
    addPick({
      issueId: row.id,
      title: row.title?.trim() || `Sak ${row.id}`,
      reason: 'recent_vote',
      activityAt: row.votedAt.toISOString(),
    });
  }

  for (const row of syncedRes.data ?? []) {
    const id = typeof row.id === 'string' ? row.id : '';
    const updated =
      typeof row.last_updated_at === 'string' ? row.last_updated_at : pastStart.toISOString();
    if (!id) continue;
    addPick({
      issueId: id,
      title: typeof row.title === 'string' ? row.title.trim() : `Sak ${id}`,
      reason: 'recent_sync',
      activityAt: updated,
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
    const activityLabel = formatDateNb(new Date(pick.activityAt));
    const reasonNb =
      pick.reason === 'recent_vote'
        ? `Nylig votering (${activityLabel})`
        : pick.reason === 'voting_soon'
          ? `Votering planlagt (${activityLabel})`
          : `Oppdatert i Stortinget (${activityLabel})`;

    out.push({
      fingerprint: `stortinget:${pick.issueId}:${pick.reason}`,
      autoSourceKind: 'stortinget_activity',
      relatedKind: 'sak',
      relatedId: pick.issueId,
      relatedTitle: enriched.title,
      canonicalUrl: url,
      sourceCorpus: `${reasonNb}\n${enriched.corpus}`,
      suggestedBody: enriched.suggestedLead,
      factReceipt: {
        sources: [{ label: 'Stortinget / stortinget_issues', url }],
        verifiedDates: [{ label: reasonNb, value: pick.activityAt.slice(0, 10), source: pick.reason }],
      },
      issueId: pick.issueId,
    });
  }

  return out;
}