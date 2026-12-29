import 'server-only';

import { getServiceSupabase } from '@/lib/supabase';
import { logPostgrestError } from '@/lib/admin/postgrest-error';

export async function savePollAdminDraftReceipt(args: {
  pollId: string;
  candidateId: string | null;
  receipt: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return { ok: false, error: 'Tjenesten er ikke konfigurert.' };
  }
  const service = getServiceSupabase();
  const nowIso = new Date().toISOString();
  const { error } = await service.from('poll_admin_draft_receipts').upsert(
    {
      poll_id: args.pollId,
      candidate_id: args.candidateId,
      receipt: args.receipt,
      updated_at: nowIso,
    },
    { onConflict: 'poll_id' },
  );
  if (error) {
    logPostgrestError('[poll-threshold] save draft receipt', error);
    return { ok: false, error: 'Kunne ikke lagre intern kilderevisjon.' };
  }
  return { ok: true };
}