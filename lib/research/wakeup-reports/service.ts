import type { UpsertWakeupReportBody } from '@/lib/research/wakeup-reports/ops-schema';
import { toWakeupReportRpcPayload } from '@/lib/research/wakeup-reports/ops-schema';
import { getServiceSupabase } from '@/lib/supabase';

export type ProcessWakeupReportUpsertResult =
  | { ok: true; id: string; request_id: string }
  | { ok: false; status: number; error: string };

export async function processWakeupReportUpsert(
  input: UpsertWakeupReportBody,
  researchTopicId: string | null,
): Promise<ProcessWakeupReportUpsertResult> {
  const service = getServiceSupabase();
  const payload = toWakeupReportRpcPayload(input, researchTopicId);

  const { data, error } = await service.rpc('n8n_upsert_wakeup_report', {
    p: payload,
  });

  if (error) {
    return { ok: false, status: 500, error: 'Lagring feilet' };
  }

  const row = data as { ok?: boolean; error?: string; id?: string; request_id?: string } | null;
  if (!row?.ok) {
    const message = row?.error ?? 'ukjent_feil';
    const status = message === 'research_topic_not_found' ? 404 : 400;
    return { ok: false, status, error: message };
  }

  return {
    ok: true,
    id: String(row.id),
    request_id: String(row.request_id ?? input.request_id),
  };
}