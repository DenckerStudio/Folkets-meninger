import { requireAdmin } from '@/lib/admin/gate';
import { getServiceSupabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return Response.json({ error: auth.error }, { status: auth.status });
  }

  const service = getServiceSupabase();
  const { data, error } = await service
    .from('publishing_some_trial_picks')
    .select('pick_date, case_key, draft_ids, channels, reason, score, log, created_at')
    .order('pick_date', { ascending: false })
    .limit(7);

  if (error) {
    if (error.code === '42P01') {
      return Response.json({ picks: [], tableMissing: true });
    }
    return Response.json({ error: 'Kunne ikke laste prøveutvalg.' }, { status: 500 });
  }

  return Response.json({ picks: data ?? [] });
}