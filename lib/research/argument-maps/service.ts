import { getServiceSupabase } from '@/lib/supabase';
import { logPostgrestError } from '@/lib/admin/postgrest-error';
import type { UpsertResearchArgumentMapBody } from '@/lib/research/argument-maps/ops-schema';
import { toRpcPayload } from '@/lib/research/argument-maps/ops-schema';

export async function upsertResearchArgumentMapViaRpc(
  input: UpsertResearchArgumentMapBody,
): Promise<{ ok: true; id: string } | { ok: false; error: string; status: number }> {
  const service = getServiceSupabase();
  const { data, error } = await service.rpc('n8n_upsert_research_argument_map', {
    p: toRpcPayload(input),
  });

  if (error) {
    logPostgrestError('[research/argument-maps] n8n_upsert_research_argument_map', error);
    return { ok: false, error: 'Kunne ikke lagre argumentkart', status: 500 };
  }

  const id = typeof data === 'string' ? data : null;
  if (!id) {
    return { ok: false, error: 'Kunne ikke lagre argumentkart', status: 500 };
  }

  return { ok: true, id };
}