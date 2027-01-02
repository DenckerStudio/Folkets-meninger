import { DEBATE_SUMMARY_SOURCE_LABEL } from '@/lib/research/debate-summaries/constants';
import { getServiceSupabase } from '@/lib/supabase';
import { logPostgrestError } from '@/lib/admin/postgrest-error';

export type DebateSummaryDraftKind =
  | 'blog'
  | 'folkets_mening'
  | 'folkets_mening_for'
  | 'folkets_mening_imot'
  | 'sak_kobling';

export function isDebateSummaryOpinionDraftKind(kind: DebateSummaryDraftKind): boolean {
  return (
    kind === 'folkets_mening' ||
    kind === 'folkets_mening_for' ||
    kind === 'folkets_mening_imot'
  );
}

export type DebateSummaryDraftRow = {
  id: string;
  package_id: string;
  draft_kind: DebateSummaryDraftKind;
  review_status: 'draft' | 'discarded' | 'approved' | 'published';
  published: boolean;
  source_label: string;
  author_kind: 'system';
  title: string | null;
  excerpt: string | null;
  body_md: string | null;
  slug: string | null;
  cms_post_id: string | null;
  cms_slug: string | null;
  opinion_stance: string | null;
  opinion_points: unknown;
  suggested_saker: unknown;
  sak_link_status: 'pending' | 'accepted' | 'rejected';
  accepted_issue_id: string | null;
  published_opinion_id: string | null;
  updated_at: string;
};

export type DebateSummaryPackageRow = {
  id: string;
  research_topic_id: string | null;
  reddit_signal_id: string | null;
  period_start: string;
  period_end: string;
  standpoints: unknown;
  updated_at: string;
  topic_title: string | null;
  signal_title: string | null;
  drafts: DebateSummaryDraftRow[];
};

const PACKAGE_SELECT =
  'id, research_topic_id, reddit_signal_id, period_start, period_end, standpoints, updated_at';

const DRAFT_SELECT =
  'id, package_id, draft_kind, review_status, published, source_label, author_kind, title, excerpt, body_md, slug, cms_post_id, cms_slug, opinion_stance, opinion_points, suggested_saker, sak_link_status, accepted_issue_id, published_opinion_id, updated_at';

function parseDraftRow(raw: Record<string, unknown>): DebateSummaryDraftRow {
  return {
    id: String(raw.id),
    package_id: String(raw.package_id),
    draft_kind: raw.draft_kind as DebateSummaryDraftKind,
    review_status: raw.review_status as DebateSummaryDraftRow['review_status'],
    published: Boolean(raw.published),
    source_label: String(raw.source_label),
    author_kind: 'system',
    title: typeof raw.title === 'string' ? raw.title : null,
    excerpt: typeof raw.excerpt === 'string' ? raw.excerpt : null,
    body_md: typeof raw.body_md === 'string' ? raw.body_md : null,
    slug: typeof raw.slug === 'string' ? raw.slug : null,
    cms_post_id: typeof raw.cms_post_id === 'string' ? raw.cms_post_id : null,
    cms_slug: typeof raw.cms_slug === 'string' ? raw.cms_slug : null,
    opinion_stance: typeof raw.opinion_stance === 'string' ? raw.opinion_stance : null,
    opinion_points: raw.opinion_points ?? [],
    suggested_saker: raw.suggested_saker ?? [],
    sak_link_status: (raw.sak_link_status as DebateSummaryDraftRow['sak_link_status']) ?? 'pending',
    accepted_issue_id: typeof raw.accepted_issue_id === 'string' ? raw.accepted_issue_id : null,
    published_opinion_id:
      typeof raw.published_opinion_id === 'string' ? raw.published_opinion_id : null,
    updated_at: String(raw.updated_at),
  };
}

export async function listDebateSummaryPackagesForAdmin(args?: {
  researchTopicId?: string | null;
  throwOnReadError?: boolean;
}): Promise<{ packages: DebateSummaryPackageRow[]; tableMissing: boolean }> {
  const service = getServiceSupabase();
  let query = service
    .from('debate_summary_packages')
    .select(PACKAGE_SELECT)
    .order('updated_at', { ascending: false })
    .limit(80);

  const topicId = args?.researchTopicId?.trim();
  if (topicId) {
    query = query.eq('research_topic_id', topicId);
  }

  const { data, error } = await query;
  if (error) {
    logPostgrestError('[admin/debate-summary-drafts] list packages', error);
    if (args?.throwOnReadError) throw error;
    const missing = error.code === '42P01' || error.message?.includes('does not exist');
    return { packages: [], tableMissing: missing };
  }

  const packagesRaw = (data ?? []) as Record<string, unknown>[];
  const packageIds = packagesRaw.map((row) => String(row.id));

  const { data: draftRows, error: draftError } =
    packageIds.length === 0
      ? { data: [], error: null }
      : await service.from('debate_summary_drafts').select(DRAFT_SELECT).in('package_id', packageIds);

  if (draftError) {
    logPostgrestError('[admin/debate-summary-drafts] list drafts', draftError);
    if (args?.throwOnReadError) throw draftError;
    return { packages: [], tableMissing: false };
  }

  const draftsByPackage = new Map<string, DebateSummaryDraftRow[]>();
  for (const raw of (draftRows ?? []) as Record<string, unknown>[]) {
    const draft = parseDraftRow(raw);
    const list = draftsByPackage.get(draft.package_id) ?? [];
    list.push(draft);
    draftsByPackage.set(draft.package_id, list);
  }

  const topicIds = packagesRaw
    .map((row) => (row.research_topic_id != null ? String(row.research_topic_id) : null))
    .filter(Boolean) as string[];
  const signalIds = packagesRaw
    .map((row) => (row.reddit_signal_id != null ? String(row.reddit_signal_id) : null))
    .filter(Boolean) as string[];

  const topicTitles = new Map<string, string>();
  if (topicIds.length > 0) {
    const { data: topics } = await service.from('research_topics').select('id, title').in('id', topicIds);
    for (const row of topics ?? []) {
      if (row.title) topicTitles.set(String(row.id), String(row.title));
    }
  }

  const signalTitles = new Map<string, string>();
  if (signalIds.length > 0) {
    const { data: signals } = await service
      .from('reddit_signals')
      .select('id, title')
      .in('id', signalIds);
    for (const row of signals ?? []) {
      if (row.title) signalTitles.set(String(row.id), String(row.title));
    }
  }

  const packages: DebateSummaryPackageRow[] = packagesRaw.map((row) => {
    const id = String(row.id);
    const researchTopicId = row.research_topic_id != null ? String(row.research_topic_id) : null;
    const redditSignalId = row.reddit_signal_id != null ? String(row.reddit_signal_id) : null;
    return {
      id,
      research_topic_id: researchTopicId,
      reddit_signal_id: redditSignalId,
      period_start: String(row.period_start),
      period_end: String(row.period_end),
      standpoints: row.standpoints ?? [],
      updated_at: String(row.updated_at),
      topic_title: researchTopicId ? topicTitles.get(researchTopicId) ?? null : null,
      signal_title: redditSignalId ? signalTitles.get(redditSignalId) ?? null : null,
      drafts: (draftsByPackage.get(id) ?? []).sort((a, b) => a.draft_kind.localeCompare(b.draft_kind)),
    };
  });

  return { packages, tableMissing: false };
}

export async function updateDebateSummaryDraftContent(args: {
  draftId: string;
  title?: string;
  excerpt?: string;
  body_md?: string;
  opinion_stance?: string;
  opinion_points?: unknown;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const service = getServiceSupabase();
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (args.title !== undefined) patch.title = args.title;
  if (args.excerpt !== undefined) patch.excerpt = args.excerpt;
  if (args.body_md !== undefined) patch.body_md = args.body_md;
  if (args.opinion_stance !== undefined) patch.opinion_stance = args.opinion_stance;
  if (args.opinion_points !== undefined) patch.opinion_points = args.opinion_points;

  const { error } = await service
    .from('debate_summary_drafts')
    .update(patch)
    .eq('id', args.draftId)
    .eq('published', false)
    .neq('review_status', 'discarded');

  if (error) {
    logPostgrestError('[admin/debate-summary-drafts] update', error);
    return { ok: false, error: 'Kunne ikke lagre endringen' };
  }
  return { ok: true };
}

export async function discardDebateSummaryDraft(
  draftId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const service = getServiceSupabase();
  const { error } = await service
    .from('debate_summary_drafts')
    .update({
      review_status: 'discarded',
      discarded_at: new Date().toISOString(),
    })
    .eq('id', draftId)
    .eq('published', false);

  if (error) {
    logPostgrestError('[admin/debate-summary-drafts] discard', error);
    return { ok: false, error: 'Kunne ikke forkaste utkastet' };
  }
  return { ok: true };
}

export async function approveDebateSummaryBlogDraft(
  draftId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const service = getServiceSupabase();
  const { error } = await service
    .from('debate_summary_drafts')
    .update({
      review_status: 'approved',
      approved_at: new Date().toISOString(),
    })
    .eq('id', draftId)
    .eq('draft_kind', 'blog')
    .eq('published', false);

  if (error) {
    logPostgrestError('[admin/debate-summary-drafts] approve blog', error);
    return { ok: false, error: 'Kunne ikke godkjenne bloggutkastet' };
  }
  return { ok: true };
}

export async function publishDebateSummaryOpinionDraft(
  draftId: string,
): Promise<{ ok: true; opinionId: string } | { ok: false; error: string }> {
  const service = getServiceSupabase();
  const { data: draft, error: loadError } = await service
    .from('debate_summary_drafts')
    .select(
      'id, draft_kind, published, title, body_md, opinion_stance, opinion_points, package_id, accepted_issue_id',
    )
    .eq('id', draftId)
    .maybeSingle();

  if (loadError || !draft) {
    return { ok: false, error: 'Fant ikke utkastet' };
  }
  if (!isDebateSummaryOpinionDraftKind(draft.draft_kind as DebateSummaryDraftKind) || draft.published) {
    return { ok: false, error: 'Ugyldig utkast' };
  }

  const { data: opinionId, error: publishError } = await service.rpc(
    'admin_publish_system_citizen_opinion',
    {
      p_title: draft.title,
      p_body: draft.body_md,
      p_stance: draft.opinion_stance ?? 'blank',
      p_points: draft.opinion_points ?? [],
      p_stortinget_issue_id: draft.accepted_issue_id,
      p_source_label: DEBATE_SUMMARY_SOURCE_LABEL,
    },
  );

  if (publishError || !opinionId) {
    logPostgrestError('[admin/debate-summary-drafts] publish opinion', publishError);
    return { ok: false, error: 'Kunne ikke publisere systemmeningen' };
  }

  const { error: updateError } = await service
    .from('debate_summary_drafts')
    .update({
      published: true,
      published_at: new Date().toISOString(),
      review_status: 'published',
      published_opinion_id: opinionId,
    })
    .eq('id', draftId);

  if (updateError) {
    logPostgrestError('[admin/debate-summary-drafts] mark published', updateError);
    return { ok: false, error: 'Meningen ble publisert, men utkastet ble ikke oppdatert' };
  }

  return { ok: true, opinionId: String(opinionId) };
}

export async function setDebateSummarySakLinkDecision(args: {
  draftId: string;
  decision: 'accepted' | 'rejected';
  issueId?: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const service = getServiceSupabase();
  const patch: Record<string, unknown> = {
    sak_link_status: args.decision,
    updated_at: new Date().toISOString(),
  };
  if (args.decision === 'accepted') {
    if (!args.issueId?.trim()) {
      return { ok: false, error: 'Velg en sak å koble' };
    }
    patch.accepted_issue_id = args.issueId.trim();
  } else {
    patch.accepted_issue_id = null;
  }

  const { error } = await service
    .from('debate_summary_drafts')
    .update(patch)
    .eq('id', args.draftId)
    .eq('draft_kind', 'sak_kobling');

  if (error) {
    logPostgrestError('[admin/debate-summary-drafts] sak link', error);
    return { ok: false, error: 'Kunne ikke lagre sakskoblingen' };
  }

  const { data: sakDraft } = await service
    .from('debate_summary_drafts')
    .select('package_id')
    .eq('id', args.draftId)
    .maybeSingle();

  if (args.decision === 'accepted' && args.issueId && sakDraft?.package_id) {
    await service
      .from('debate_summary_drafts')
      .update({ accepted_issue_id: args.issueId.trim() })
      .eq('package_id', sakDraft.package_id)
      .in('draft_kind', ['folkets_mening', 'folkets_mening_for', 'folkets_mening_imot'])
      .eq('published', false);
  }

  return { ok: true };
}