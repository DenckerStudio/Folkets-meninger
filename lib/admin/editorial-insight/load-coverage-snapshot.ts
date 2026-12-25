import 'server-only';

import type { ContentCoverageSnapshot } from '@/lib/admin/editorial-insight/gap-analysis';
import { listPublishedBlogPosts } from '@/lib/blog/service';
import { getServiceSupabase } from '@/lib/supabase';
import { logPostgrestError } from '@/lib/admin/postgrest-error';

const RECENT_BLOG_DAYS = 60;

export async function loadInsightCoverageSnapshot(): Promise<ContentCoverageSnapshot> {
  const blogSlugs = new Set<string>();
  const blogRecentIssueIds = new Set<string>();
  const glossarySlugs = new Set<string>();
  const pollIssueIds = new Set<string>();
  const blogPublishedAfterMs = Date.now() - RECENT_BLOG_DAYS * 24 * 60 * 60 * 1000;

  try {
    const posts = await listPublishedBlogPosts(120);
    for (const post of posts) {
      if (post.slug) blogSlugs.add(post.slug.toLowerCase());
      const publishedAt = post.published_at ? Date.parse(post.published_at) : 0;
      if (publishedAt >= blogPublishedAfterMs) {
        for (const sakId of post.related_sak_ids ?? []) {
          if (sakId?.trim()) blogRecentIssueIds.add(sakId.trim());
        }
      }
    }
  } catch {
    /* CMS kan være utilgjengelig i dev */
  }

  if (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    const service = getServiceSupabase();
    const [{ data: glossary }, { data: polls }] = await Promise.all([
      service.from('political_glossary_terms').select('slug').eq('is_active', true).limit(500),
      service
        .from('polls')
        .select('stortinget_issue_id')
        .eq('track', 'stortinget')
        .neq('status', 'archived')
        .limit(400),
    ]);
    if (glossary) {
      for (const row of glossary) {
        const slug = typeof row.slug === 'string' ? row.slug.toLowerCase() : '';
        if (slug) glossarySlugs.add(slug);
      }
    } else {
      logPostgrestError('[editorial-insight] glossary', { message: 'missing' });
    }
    for (const row of polls ?? []) {
      const issueId =
        typeof row.stortinget_issue_id === 'string' ? row.stortinget_issue_id.trim() : '';
      if (issueId) pollIssueIds.add(issueId);
    }
  }

  return {
    blogSlugs,
    blogRecentIssueIds,
    glossarySlugs,
    pollIssueIds,
    blogPublishedAfterMs,
  };
}