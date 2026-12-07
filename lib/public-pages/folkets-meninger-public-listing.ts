import { getAnonSupabase } from '@/lib/supabase';
import {
  meetsFolketsMeningerListingThreshold,
  MIN_PUBLISHED_OPINIONS_FOR_PUBLIC_FOLKETS_MENINGER_LISTING,
} from '@/lib/public-pages/listing-thresholds';

function supabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

/** True when the public Folkets meninger list has enough content to index and promote to guests. */
export async function hasPublicFolketsMeningerListingContent(): Promise<boolean> {
  if (!supabaseConfigured()) return false;

  const supabase = getAnonSupabase();
  const { count, error } = await supabase
    .from('citizen_opinions')
    .select('id', { count: 'exact', head: true })
    .eq('is_removed', false);

  if (error) {
    console.error('hasPublicFolketsMeningerListingContent:', error.message);
    return false;
  }

  return meetsFolketsMeningerListingThreshold(count ?? 0);
}

export { MIN_PUBLISHED_OPINIONS_FOR_PUBLIC_FOLKETS_MENINGER_LISTING };