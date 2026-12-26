import 'server-only';

import type { SomeMotorFreshnessConfig } from '@/lib/admin/publishing-studio/some-motor/config';
import { getServiceSupabase } from '@/lib/supabase';

function daysBetween(from: Date, to: Date): number {
  return (to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000);
}

function parseIso(value: string | null | undefined): Date | null {
  if (!value?.trim()) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export type FreshnessEvalResult =
  | { ok: true }
  | { ok: false; reason: string };

export async function evaluateSomeMotorIssueFreshness(args: {
  issueId: string;
  now: Date;
  config: SomeMotorFreshnessConfig;
}): Promise<FreshnessEvalResult> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('stortinget_issues')
    .select('id, last_synced_at')
    .eq('id', args.issueId)
    .maybeSingle();

  if (error || !data) {
    return { ok: true };
  }

  const lastSynced = parseIso(
    typeof data.last_synced_at === 'string' ? data.last_synced_at : null,
  );
  if (!lastSynced) {
    return { ok: true };
  }

  const idleDays = daysBetween(lastSynced, args.now);
  if (idleDays <= args.config.staleAfterDays) {
    return { ok: true };
  }

  const recentCutoff = new Date(args.now);
  recentCutoff.setDate(recentCutoff.getDate() - args.config.recentActivityDays);

  const poll = await service
    .from('polls')
    .select('id, updated_at')
    .eq('stortinget_issue_id', args.issueId)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  const pollUpdated = parseIso(
    poll.data && typeof poll.data.updated_at === 'string' ? poll.data.updated_at : null,
  );
  if (pollUpdated && pollUpdated >= recentCutoff) {
    return { ok: true };
  }

  const topic = await service
    .from('research_topics')
    .select('id, seriousness_score, updated_at')
    .eq('stortinget_issue_id', args.issueId)
    .order('seriousness_score', { ascending: false })
    .limit(1)
    .maybeSingle();

  const topicUpdated = parseIso(
    topic.data && typeof topic.data.updated_at === 'string' ? topic.data.updated_at : null,
  );
  const seriousness =
    topic.data && typeof topic.data.seriousness_score === 'number'
      ? topic.data.seriousness_score
      : 0;
  if (topicUpdated && topicUpdated >= recentCutoff && seriousness >= 55) {
    return { ok: true };
  }

  return {
    ok: false,
    reason: `Sak ${args.issueId} uten aktivitet på ${Math.floor(idleDays)} dager (terskel ${args.config.staleAfterDays} d).`,
  };
}