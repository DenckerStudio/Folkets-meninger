import { buildDebateSummaryDrafts } from '@/lib/research/debate-summaries/build-drafts';
import { parseStoredDebateStandpoints } from '@/lib/research/debate-summaries/parse-stored-standpoints';
import type { UpsertDebateSummaryBody } from '@/lib/research/debate-summaries/ops-schema';
import {
  buildDebateDraftRerenderPatch,
  type DebateDraftRerenderPatch,
} from '@/lib/research/debate-summaries/rerender-draft-patches';
import { getServiceSupabase } from '@/lib/supabase';
import { logPostgrestError } from '@/lib/admin/postgrest-error';

export type RerenderDebateDraftEntryPreview = {
  draft_id: string;
  draft_kind: string;
} & DebateDraftRerenderPatch;

export type RerenderDebateDraftPackagePreview = {
  package_id: string;
  drafts: RerenderDebateDraftEntryPreview[];
};

export type RerenderUnpublishedDebateDraftsResult =
  | {
      ok: true;
      dry_run: boolean;
      packages: RerenderDebateDraftPackagePreview[];
      updated_draft_count: number;
    }
  | { ok: false; error: string };

type PackageRow = {
  id: string;
  research_topic_id: string | null;
  reddit_signal_id: string | null;
  period_start: string;
  period_end: string;
  standpoints: unknown;
  analyzed_comment_count: number | null;
};

async function loadThemeHintForPackage(row: PackageRow): Promise<string | null> {
  const service = getServiceSupabase();
  if (row.research_topic_id) {
    const { data } = await service
      .from('research_topics')
      .select('title')
      .eq('id', row.research_topic_id)
      .maybeSingle();
    return typeof data?.title === 'string' ? data.title : null;
  }
  if (row.reddit_signal_id) {
    const { data } = await service
      .from('reddit_signals')
      .select('title')
      .eq('id', row.reddit_signal_id)
      .maybeSingle();
    return typeof data?.title === 'string' ? data.title : null;
  }
  return null;
}

function toUpsertBody(row: PackageRow, standpoints: UpsertDebateSummaryBody['standpoints']) {
  return {
    research_topic_id: row.research_topic_id,
    reddit_signal_id: row.reddit_signal_id,
    period_start: row.period_start,
    period_end: row.period_end,
    standpoints,
    ...(row.analyzed_comment_count != null
      ? { analyzed_comment_count: row.analyzed_comment_count }
      : {}),
  } satisfies UpsertDebateSummaryBody;
}

function patchToDbUpdate(patch: DebateDraftRerenderPatch): Record<string, unknown> {
  const update: Record<string, unknown> = {
    title: patch.title,
    body_md: patch.body_md,
  };
  if (patch.excerpt !== undefined) update.excerpt = patch.excerpt;
  if (patch.opinion_stance !== undefined) update.opinion_stance = patch.opinion_stance;
  if (patch.opinion_points !== undefined) update.opinion_points = patch.opinion_points;
  return update;
}

export async function rerenderUnpublishedDebateSummaryDrafts(args?: {
  dryRun?: boolean;
  packageId?: string | null;
}): Promise<RerenderUnpublishedDebateDraftsResult> {
  const dryRun = args?.dryRun !== false;
  const service = getServiceSupabase();

  let packageQuery = service
    .from('debate_summary_packages')
    .select(
      'id, research_topic_id, reddit_signal_id, period_start, period_end, standpoints, analyzed_comment_count',
    )
    .order('updated_at', { ascending: false })
    .limit(40);

  const packageId = args?.packageId?.trim();
  if (packageId) {
    packageQuery = packageQuery.eq('id', packageId);
  }

  const { data: packagesRaw, error: packageError } = await packageQuery;
  if (packageError) {
    logPostgrestError('[debate-summaries/rerender] list packages', packageError);
    return { ok: false, error: 'Kunne ikke lese debattpakker' };
  }

  const previews: RerenderDebateDraftPackagePreview[] = [];
  let updatedDraftCount = 0;

  for (const raw of (packagesRaw ?? []) as PackageRow[]) {
    const standpoints = parseStoredDebateStandpoints(raw.standpoints);
    if (!standpoints || standpoints.length === 0) continue;

    const { data: drafts, error: draftError } = await service
      .from('debate_summary_drafts')
      .select('id, draft_kind, published, review_status')
      .eq('package_id', raw.id);

    if (draftError) {
      logPostgrestError('[debate-summaries/rerender] list drafts', draftError);
      return { ok: false, error: 'Kunne ikke lese utkast' };
    }

    const eligible = (drafts ?? []).filter(
      (d) =>
        d.published === false &&
        d.review_status !== 'discarded' &&
        d.review_status !== 'published',
    );
    if (eligible.length === 0) continue;

    const themeHint = await loadThemeHintForPackage(raw);
    const built = buildDebateSummaryDrafts({
      input: toUpsertBody(raw, standpoints),
      packageId: raw.id,
      themeHint,
      sakCandidates: [],
    });

    const draftPreviews: RerenderDebateDraftEntryPreview[] = [];

    for (const draft of eligible as Array<{ id: string; draft_kind: string }>) {
      const patch = buildDebateDraftRerenderPatch(draft.draft_kind, built);
      if (!patch) continue;

      draftPreviews.push({
        draft_id: String(draft.id),
        draft_kind: draft.draft_kind,
        ...patch,
      });

      if (dryRun) continue;

      const { error: updateError } = await service
        .from('debate_summary_drafts')
        .update(patchToDbUpdate(patch))
        .eq('id', draft.id)
        .eq('published', false)
        .in('review_status', ['draft', 'approved']);

      if (updateError) {
        logPostgrestError('[debate-summaries/rerender] update draft', updateError);
        return { ok: false, error: 'Kunne ikke oppdatere utkast' };
      }
      updatedDraftCount += 1;
    }

    if (draftPreviews.length > 0) {
      previews.push({
        package_id: raw.id,
        drafts: draftPreviews,
      });
    }
  }

  return {
    ok: true,
    dry_run: dryRun,
    packages: previews,
    updated_draft_count: updatedDraftCount,
  };
}