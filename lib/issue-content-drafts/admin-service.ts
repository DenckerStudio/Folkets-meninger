import { logPostgrestError } from '@/lib/admin/postgrest-error';
import { getServiceSupabase } from '@/lib/supabase';

export type IssueContentDraftAdminRow = {
  issueId: string;
  issueTitle: string | null;
  qualityFlag: boolean | null;
  qualityReason: string | null;
  neutralityFlag: boolean | null;
  neutralityReason: string | null;
  tags: string[] | null;
  similarIssueIds: string[] | null;
  seoDescription: string | null;
  published: boolean;
  publishedAt: string | null;
  qualityModel: string | null;
  tagsModel: string | null;
  seoModel: string | null;
  qualityUpdatedAt: string | null;
  tagsUpdatedAt: string | null;
  seoUpdatedAt: string | null;
  updatedAt: string | null;
};

function normalizeStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const items = value
    .map((entry) => (typeof entry === 'string' ? entry.trim() : ''))
    .filter(Boolean);
  return items.length ? items : null;
}

function normalizeRow(
  draft: Record<string, unknown>,
  issueTitle: string | null,
): IssueContentDraftAdminRow | null {
  const issueId = typeof draft.issue_id === 'string' ? draft.issue_id : '';
  if (!issueId) return null;
  return {
    issueId,
    issueTitle,
    qualityFlag: typeof draft.quality_flag === 'boolean' ? draft.quality_flag : null,
    qualityReason: typeof draft.quality_reason === 'string' ? draft.quality_reason : null,
    neutralityFlag:
      typeof draft.neutrality_flag === 'boolean' ? draft.neutrality_flag : null,
    neutralityReason:
      typeof draft.neutrality_reason === 'string' ? draft.neutrality_reason : null,
    tags: normalizeStringArray(draft.tags),
    similarIssueIds: normalizeStringArray(draft.similar_issue_ids),
    seoDescription:
      typeof draft.seo_description === 'string' ? draft.seo_description : null,
    published: draft.published === true,
    publishedAt: typeof draft.published_at === 'string' ? draft.published_at : null,
    qualityModel: typeof draft.quality_model === 'string' ? draft.quality_model : null,
    tagsModel: typeof draft.tags_model === 'string' ? draft.tags_model : null,
    seoModel: typeof draft.seo_model === 'string' ? draft.seo_model : null,
    qualityUpdatedAt:
      typeof draft.quality_updated_at === 'string' ? draft.quality_updated_at : null,
    tagsUpdatedAt: typeof draft.tags_updated_at === 'string' ? draft.tags_updated_at : null,
    seoUpdatedAt: typeof draft.seo_updated_at === 'string' ? draft.seo_updated_at : null,
    updatedAt: typeof draft.updated_at === 'string' ? draft.updated_at : null,
  };
}

export async function listIssueContentDraftsForAdminReview(): Promise<IssueContentDraftAdminRow[]> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('issue_content_drafts')
    .select(
      'issue_id, quality_flag, quality_reason, neutrality_flag, neutrality_reason, tags, similar_issue_ids, seo_description, published, published_at, quality_model, tags_model, seo_model, quality_updated_at, tags_updated_at, seo_updated_at, updated_at',
    )
    .or('quality_flag.eq.true,neutrality_flag.eq.true')
    .is('review_dismissed_at', null)
    .order('updated_at', { ascending: false });

  if (error) {
    logPostgrestError('[admin/issue-content-drafts] list failed', error);
    throw error;
  }

  const issueIds = (data ?? [])
    .map((row) => (typeof row.issue_id === 'string' ? row.issue_id : ''))
    .filter(Boolean);

  const titleById = new Map<string, string>();
  if (issueIds.length) {
    const { data: issues, error: issuesError } = await service
      .from('stortinget_issues')
      .select('id, title')
      .in('id', issueIds);
    if (issuesError) {
      logPostgrestError('[admin/issue-content-drafts] issue titles failed', issuesError);
    } else {
      for (const issue of issues ?? []) {
        const id = typeof issue.id === 'string' ? issue.id : '';
        const title = typeof issue.title === 'string' ? issue.title.trim() : '';
        if (id && title) titleById.set(id, title);
      }
    }
  }

  const rows: IssueContentDraftAdminRow[] = [];
  for (const draft of data ?? []) {
    const issueId =
      typeof draft.issue_id === 'string' ? draft.issue_id : '';
    const normalized = normalizeRow(draft as Record<string, unknown>, titleById.get(issueId) ?? null);
    if (normalized) rows.push(normalized);
  }
  return rows;
}

export async function setIssueContentDraftPublished(
  adminUserId: string,
  issueId: string,
  published: boolean,
): Promise<{ ok: boolean; error?: string }> {
  const service = getServiceSupabase();
  if (published) {
    const { data: draft, error: readError } = await service
      .from('issue_content_drafts')
      .select('seo_description')
      .eq('issue_id', issueId.trim())
      .maybeSingle();
    if (readError) {
      logPostgrestError('[admin/issue-content-drafts] publish read failed', readError);
      return { ok: false, error: readError.message };
    }
    const seo =
      typeof draft?.seo_description === 'string' ? draft.seo_description.trim() : '';
    if (!seo) {
      return { ok: false, error: 'missing_seo_description' };
    }
  }

  const { data, error } = await service.rpc('admin_set_issue_content_draft_published', {
    p_admin_user_id: adminUserId,
    p_issue_id: issueId.trim(),
    p_published: published,
  });

  if (error) {
    logPostgrestError('[admin/issue-content-drafts] publish failed', error);
    return { ok: false, error: error.message };
  }

  const result = data as { ok?: boolean; error?: string } | null;
  if (!result?.ok) {
    return { ok: false, error: result?.error ?? 'ukjent_feil' };
  }
  return { ok: true };
}

/** Fjerner saken fra utkastkøen uten å slette flagg, årsaker eller SEO/tagger. */
export async function dismissIssueContentDraftFromQueue(
  issueId: string,
): Promise<{ ok: boolean; error?: string }> {
  const service = getServiceSupabase();
  const dismissedAt = new Date().toISOString();
  const { data, error } = await service
    .from('issue_content_drafts')
    .update({
      review_dismissed_at: dismissedAt,
      updated_at: dismissedAt,
    })
    .eq('issue_id', issueId.trim())
    .or('quality_flag.eq.true,neutrality_flag.eq.true')
    .is('review_dismissed_at', null)
    .select('issue_id')
    .maybeSingle();

  if (error) {
    logPostgrestError('[admin/issue-content-drafts] dismiss failed', error);
    return { ok: false, error: error.message };
  }
  if (!data) {
    return { ok: false, error: 'not_found' };
  }
  return { ok: true };
}