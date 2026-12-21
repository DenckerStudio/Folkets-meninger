import { mapPoliticianMediaAppearanceRow } from '@/lib/politician-media/db-map';
import type { PoliticianMediaAppearance, PoliticianMediaAppearanceRow } from '@/lib/politician-media/types';
import { getAnonSupabase } from '@/lib/supabase';

function mediaDbConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim(),
  );
}

export async function loadPoliticianMediaAppearances(
  politicianId: string,
): Promise<PoliticianMediaAppearance[]> {
  if (!mediaDbConfigured()) {
    return [];
  }

  const supabase = getAnonSupabase();
  const { data, error } = await supabase
    .from('politician_media_appearances')
    .select(
      'id, politician_id, source, episode_prf_id, episode_title, air_date, topic, summary_stance, source_url',
    )
    .eq('politician_id', politicianId)
    .order('air_date', { ascending: false });

  if (error) {
    console.warn('politician_media_appearances read failed', error.message);
    return [];
  }

  return ((data ?? []) as PoliticianMediaAppearanceRow[]).map(mapPoliticianMediaAppearanceRow);
}