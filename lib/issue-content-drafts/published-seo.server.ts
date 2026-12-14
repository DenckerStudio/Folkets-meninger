import 'server-only';

import { cache } from 'react';
import { getServiceSupabase } from '@/lib/supabase';

/** Publisert SEO-beskrivelse for saksside-metadata (kun når admin har slått på publisering). */
export const getPublishedIssueSeoDescription = cache(async (issueId: string): Promise<string | null> => {
  const id = issueId.trim();
  if (!id) return null;
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }

  try {
    const service = getServiceSupabase();
    const { data, error } = await service
      .from('issue_content_drafts')
      .select('seo_description')
      .eq('issue_id', id)
      .eq('published', true)
      .maybeSingle();

    if (error || !data) return null;
    const seo =
      typeof data.seo_description === 'string' ? data.seo_description.trim() : '';
    return seo || null;
  } catch {
    return null;
  }
});