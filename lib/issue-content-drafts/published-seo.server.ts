import 'server-only';

import { cache } from 'react';
import { getServiceSupabase } from '@/lib/supabase';

export type PublishedIssuePublicContent = {
  tags: string[];
  similarIssueIds: string[];
  seoDescription: string | null;
};

function normalizeTags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const tags: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const tag = item.trim();
    if (tag) tags.push(tag);
  }
  return tags;
}

function normalizeSimilarIssueIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const ids: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const id = item.trim();
    if (id) ids.push(id);
  }
  return ids.slice(0, 5);
}

async function loadPublishedIssuePublicContentRow(
  issueId: string,
): Promise<PublishedIssuePublicContent | null> {
  const id = issueId.trim();
  if (!id) return null;
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }

  try {
    const service = getServiceSupabase();
    const { data, error } = await service
      .from('issue_content_drafts')
      .select('tags, similar_issue_ids, seo_description')
      .eq('issue_id', id)
      .eq('published', true)
      .maybeSingle();

    if (error || !data) return null;

    const seo =
      typeof data.seo_description === 'string' ? data.seo_description.trim() : '';

    return {
      tags: normalizeTags(data.tags),
      similarIssueIds: normalizeSimilarIssueIds(data.similar_issue_ids),
      seoDescription: seo || null,
    };
  } catch {
    return null;
  }
}

/** Publiserte emneknagger og lignende-saker-id-er for sakssiden (ikke kvalitet/SEO-flagg). */
export const getPublishedIssuePublicContent = cache(
  async (issueId: string): Promise<PublishedIssuePublicContent | null> =>
    loadPublishedIssuePublicContentRow(issueId),
);

/** Publisert SEO-beskrivelse for saksside-metadata (kun når admin har slått på publisering). */
export const getPublishedIssueSeoDescription = cache(async (issueId: string): Promise<string | null> => {
  const row = await getPublishedIssuePublicContent(issueId);
  return row?.seoDescription ?? null;
});