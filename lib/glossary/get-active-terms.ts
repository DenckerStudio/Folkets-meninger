import 'server-only';

import { unstable_cache } from 'next/cache';
import {
  POLITICAL_GLOSSARY_CACHE_TAG,
  POLITICAL_GLOSSARY_REVALIDATE_SECONDS,
} from '@/lib/glossary/constants';
import { isMissingPoliticalGlossaryTable } from '@/lib/glossary/postgrest-errors';
import type { PublicPoliticalGlossaryTerm } from '@/lib/glossary/types';
import { getAnonSupabase } from '@/lib/supabase';

async function fetchActiveGlossaryTermsUncached(): Promise<PublicPoliticalGlossaryTerm[]> {
  try {
    const supabase = getAnonSupabase();
    const { data, error } = await supabase
      .from('political_glossary_terms')
      .select('slug, term, aliases, short_definition, category, read_more_url')
      .eq('is_active', true)
      .order('term', { ascending: true });

    if (error) {
      if (isMissingPoliticalGlossaryTable(error)) {
        return [];
      }
      throw error;
    }

    return (data ?? []) as PublicPoliticalGlossaryTerm[];
  } catch (error) {
    if (isMissingPoliticalGlossaryTable(error as { code?: string; message?: string })) {
      return [];
    }
    console.error('fetchActiveGlossaryTermsUncached:', error);
    return [];
  }
}

const cachedActiveTerms = unstable_cache(
  fetchActiveGlossaryTermsUncached,
  [POLITICAL_GLOSSARY_CACHE_TAG],
  {
    revalidate: POLITICAL_GLOSSARY_REVALIDATE_SECONDS,
    tags: [POLITICAL_GLOSSARY_CACHE_TAG],
  },
);

export async function getActiveGlossaryTerms(): Promise<PublicPoliticalGlossaryTerm[]> {
  return cachedActiveTerms();
}