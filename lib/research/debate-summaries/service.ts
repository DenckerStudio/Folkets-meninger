import { createBlogDraft } from '@/lib/blog/service';
import { DEBATE_SUMMARY_BLOG_SOURCE_PREFIX } from '@/lib/research/debate-summaries/constants';
import {
  buildDebateSummaryDrafts,
  buildDebateSummarySearchQuery,
} from '@/lib/research/debate-summaries/build-drafts';
import type { UpsertDebateSummaryBody } from '@/lib/research/debate-summaries/ops-schema';
import { toDebateSummaryRpcPayload } from '@/lib/research/debate-summaries/ops-schema';
import { searchDebateSummarySakCandidates } from '@/lib/research/debate-summaries/sak-search';
import { getServiceSupabase } from '@/lib/supabase';
import { logPostgrestError } from '@/lib/admin/postgrest-error';

type RpcUpsertResult = {
  ok?: boolean;
  error?: string;
  package_id?: string;
  draft_ids?: {
    blog?: string;
    folkets_mening?: string;
    folkets_mening_for?: string;
    folkets_mening_imot?: string;
    sak_kobling?: string;
  };
};

export type ProcessDebateSummaryUpsertResult =
  | {
      ok: true;
      package_id: string;
      draft_ids: {
        blog: string;
        folkets_mening_for: string;
        folkets_mening_imot: string;
        sak_kobling: string;
      };
      cms_post_id?: string;
      cms_slug?: string;
    }
  | { ok: false; status: number; error: string };

function debateBlogSourceEvent(packageId: string): string {
  return `${DEBATE_SUMMARY_BLOG_SOURCE_PREFIX}${packageId}`;
}

async function loadThemeHint(input: UpsertDebateSummaryBody): Promise<string | null> {
  const service = getServiceSupabase();
  if (input.research_topic_id) {
    const { data } = await service
      .from('research_topics')
      .select('title')
      .eq('id', input.research_topic_id)
      .maybeSingle();
    return typeof data?.title === 'string' ? data.title : null;
  }
  if (input.reddit_signal_id) {
    const { data } = await service
      .from('reddit_signals')
      .select('title')
      .eq('id', input.reddit_signal_id)
      .maybeSingle();
    return typeof data?.title === 'string' ? data.title : null;
  }
  return null;
}

export async function processDebateSummaryUpsert(
  input: UpsertDebateSummaryBody,
): Promise<ProcessDebateSummaryUpsertResult> {
  const service = getServiceSupabase();
  const { data, error } = await service.rpc('n8n_upsert_debate_summary_package', {
    p: toDebateSummaryRpcPayload(input),
  });

  if (error) {
    logPostgrestError('[debate-summaries] n8n_upsert_debate_summary_package', error);
    return { ok: false, status: 500, error: 'Kunne ikke lagre oppsummeringen' };
  }

  const rpcResult = (data ?? {}) as RpcUpsertResult;
  if (!rpcResult.ok || !rpcResult.package_id || !rpcResult.draft_ids) {
    const code = rpcResult.error ?? 'upsert_failed';
    const status =
      code === 'research_topic_not_found' || code === 'reddit_signal_not_found' ? 404 : 400;
    return { ok: false, status, error: code };
  }

  const packageId = rpcResult.package_id;
  const themeHint = await loadThemeHint(input);
  const searchQuery = buildDebateSummarySearchQuery(input, themeHint);
  const sakCandidates = await searchDebateSummarySakCandidates(searchQuery, 3);
  const built = buildDebateSummaryDrafts({
    input,
    packageId,
    themeHint,
    sakCandidates,
  });

  const blogResult = await createBlogDraft({
    slug: built.blog.slug,
    title: built.blog.title,
    excerpt: built.blog.excerpt,
    body_md: built.blog.body_md,
    source_event: debateBlogSourceEvent(packageId),
    suggested_tags: ['debatt'],
  });

  let cmsPostId: string | undefined;
  let cmsSlug: string | undefined;
  if (blogResult.ok) {
    cmsPostId = blogResult.id;
    cmsSlug = blogResult.slug;
  }

  const draftIds = rpcResult.draft_ids;
  const blogDraftId = draftIds.blog;
  const opinionForId = draftIds.folkets_mening_for ?? draftIds.folkets_mening;
  const opinionImotId = draftIds.folkets_mening_imot;
  const sakDraftId = draftIds.sak_kobling;
  if (!blogDraftId || !opinionForId || !sakDraftId) {
    return { ok: false, status: 500, error: 'draft_ids_missing' };
  }

  const updates: Array<{ id: string; patch: Record<string, unknown> }> = [
    {
      id: blogDraftId,
      patch: {
        title: built.blog.title,
        excerpt: built.blog.excerpt,
        body_md: built.blog.body_md,
        slug: built.blog.slug,
        cms_post_id: cmsPostId ?? null,
        cms_slug: cmsSlug ?? null,
      },
    },
    {
      id: opinionForId,
      patch: {
        title: built.folketsMeningFor.title,
        body_md: built.folketsMeningFor.body,
        opinion_stance: built.folketsMeningFor.stance,
        opinion_points: built.folketsMeningFor.points,
      },
    },
    {
      id: sakDraftId,
      patch: {
        suggested_saker: built.sakKobling.suggested_saker,
      },
    },
  ];

  if (opinionImotId) {
    updates.push({
      id: opinionImotId,
      patch: {
        title: built.folketsMeningImot.title,
        body_md: built.folketsMeningImot.body,
        opinion_stance: built.folketsMeningImot.stance,
        opinion_points: built.folketsMeningImot.points,
      },
    });
  }

  for (const entry of updates) {
    const { error: updateError } = await service
      .from('debate_summary_drafts')
      .update(entry.patch)
      .eq('id', entry.id)
      .eq('published', false)
      .in('review_status', ['draft', 'approved']);

    if (updateError) {
      logPostgrestError('[debate-summaries] update drafts', updateError);
      return { ok: false, status: 500, error: 'Kunne ikke oppdatere utkast' };
    }
  }

  return {
    ok: true,
    package_id: packageId,
    draft_ids: {
      blog: blogDraftId,
      folkets_mening_for: opinionForId,
      folkets_mening_imot: opinionImotId ?? opinionForId,
      sak_kobling: sakDraftId,
    },
    ...(cmsPostId ? { cms_post_id: cmsPostId, cms_slug: cmsSlug } : {}),
  };
}