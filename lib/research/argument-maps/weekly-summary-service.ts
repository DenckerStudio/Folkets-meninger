import { logPostgrestError } from '@/lib/admin/postgrest-error';
import type { UpsertResearchIssueWeeklySummaryBody } from '@/lib/research/argument-maps/ops-schema';
import { weeklySummaryToRpcPayload } from '@/lib/research/argument-maps/ops-schema';
import { getServiceSupabase } from '@/lib/supabase';

export async function upsertResearchIssueWeeklySummaryViaRpc(
  input: UpsertResearchIssueWeeklySummaryBody,
): Promise<{ ok: true; id: string } | { ok: false; error: string; status: number }> {
  const service = getServiceSupabase();
  const { data, error } = await service.rpc('n8n_upsert_research_issue_weekly_summary', {
    p: weeklySummaryToRpcPayload(input),
  });

  if (error) {
    logPostgrestError('[research/argument-maps] n8n_upsert_research_issue_weekly_summary', error);
    return { ok: false, error: 'Kunne ikke lagre ukessammendrag', status: 500 };
  }

  const id = typeof data === 'string' ? data : null;
  if (!id) {
    return { ok: false, error: 'Kunne ikke lagre ukessammendrag', status: 500 };
  }

  return { ok: true, id };
}