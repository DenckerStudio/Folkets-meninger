import 'server-only';

import { logPostgrestError } from '@/lib/admin/postgrest-error';
import { automaticNewsletterUpdatedBy } from '@/lib/admin/publishing-studio/newsletter-automatic-patch';
import { isNewsletterWorkflowOpenForContentPatch } from '@/lib/admin/publishing-studio/newsletter-draft-target';
import {
  isOpenWeeklyNewsletterAppendTarget,
  newsletterAppendOptimisticPinsMatch,
  type NewsletterAppendOptimisticPins,
} from '@/lib/admin/publishing-studio/newsletter-weekly-append';
import {
  rawItemsFromNewsletterDbRow,
  rowHasNullishItems,
  type NewsletterDraftDbRow,
} from '@/lib/admin/publishing-studio/newsletter-row-read';
import {
  getNewsletterDraftForAdmin,
  type NewsletterDraftRow,
} from '@/lib/admin/publishing-studio/service';
import { getServiceSupabase } from '@/lib/supabase';

const NEWSLETTER_SELECT =
  'id, workflow_status, draft_name, subject, preheader, intro_text, body_html, weekly_sources, items, scheduled_at, listmonk_campaign_ref, generation_fingerprint, internal_fact_receipt, created_at, updated_at';

export type NewsletterDraftWithRawItems = NewsletterDraftRow & {
  itemsRaw: unknown;
  weeklySourcesRaw: unknown;
};

export async function readNewsletterDraftWithRawById(
  id: string,
): Promise<
  | { ok: true; row: NewsletterDraftWithRawItems }
  | { ok: false; status: 404 | 503; error: string }
> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('publishing_newsletter_drafts')
    .select(NEWSLETTER_SELECT)
    .eq('id', id)
    .maybeSingle();

  if (error) {
    logPostgrestError('[admin/newsletter] read draft with items', error);
    return { ok: false, status: 503, error: 'Kunne ikke lese nyhetsbrevutkastet.' };
  }
  if (!data) {
    return { ok: false, status: 404, error: 'Fant ikke nyhetsbrevutkastet.' };
  }
  const dbRow = data as NewsletterDraftDbRow;
  if (rowHasNullishItems(dbRow)) {
    return {
      ok: false,
      status: 503,
      error: 'Nyhetsbrevutkastet mangler items-felt i databasen.',
    };
  }
  const reload = await getNewsletterDraftForAdmin(id);
  if (!reload.draft) {
    return { ok: false, status: 404, error: 'Fant ikke nyhetsbrevutkastet.' };
  }
  return {
    ok: true,
    row: {
      ...reload.draft,
      itemsRaw: rawItemsFromNewsletterDbRow(dbRow),
      weeklySourcesRaw: dbRow.weekly_sources ?? null,
    },
  };
}

async function reloadNewsletterWithRaw(
  id: string,
): Promise<NewsletterDraftWithRawItems | { error: string }> {
  const read = await readNewsletterDraftWithRawById(id);
  if (!read.ok) return { error: read.error };
  return read.row;
}

export async function patchNewsletterDraftOptimistic(args: {
  target: NewsletterAppendOptimisticPins & { id: string };
  actorUserId?: string | null;
  buildPatch: (fresh: NewsletterDraftWithRawItems) => Record<string, unknown> | null;
  /** Når buildPatch returnerer null: ingen DB-skriving, men returner gjeldende rad. */
  idempotentNoOp?: boolean;
}): Promise<
  | { ok: true; draft: NewsletterDraftRow }
  | { ok: false; status: 409 | 404 | 503; error: string }
> {
  const pinsFromTarget = (row: NewsletterAppendOptimisticPins & { id: string }) => ({
    updatedAt: row.updatedAt,
    workflowStatus: row.workflowStatus,
    scheduledAt: row.scheduledAt,
    listmonkCampaignRef: row.listmonkCampaignRef,
  });

  const attempt = async (
    row: NewsletterAppendOptimisticPins & { id: string },
  ): Promise<{ draft: NewsletterDraftRow | null; conflict: boolean; readError?: string }> => {
    const fresh = await reloadNewsletterWithRaw(row.id);
    if ('error' in fresh) return { draft: null, conflict: false, readError: fresh.error };
    if (!fresh) return { draft: null, conflict: false };
    if (!newsletterAppendOptimisticPinsMatch(pinsFromTarget(row), fresh)) {
      return { draft: null, conflict: true };
    }
    if (!isOpenWeeklyNewsletterAppendTarget(fresh)) {
      return { draft: null, conflict: true };
    }

    const patch = args.buildPatch(fresh);
    if (!patch) {
      if (args.idempotentNoOp) {
        const parsed = await getNewsletterDraftForAdmin(fresh.id);
        return { draft: parsed.draft, conflict: false };
      }
      return { draft: null, conflict: true };
    }

    const safePatch = { ...patch };
    if (
      safePatch.workflow_status !== undefined &&
      !isNewsletterWorkflowOpenForContentPatch(String(safePatch.workflow_status))
    ) {
      delete safePatch.workflow_status;
    }

    if (
      fresh.workflowStatus === 'godkjent' ||
      fresh.workflowStatus === 'avvist' ||
      fresh.workflowStatus === 'scheduled'
    ) {
      return { draft: null, conflict: true };
    }

    const service = getServiceSupabase();
    const { data, error } = await service
      .from('publishing_newsletter_drafts')
      .update({
        ...safePatch,
        updated_by: automaticNewsletterUpdatedBy(args.actorUserId),
      })
      .eq('id', fresh.id)
      .eq('updated_at', fresh.updatedAt)
      .eq('workflow_status', fresh.workflowStatus)
      .select(NEWSLETTER_SELECT)
      .maybeSingle();

    if (error) {
      logPostgrestError('[admin/newsletter] optimistic patch', error);
      return { draft: null, conflict: false };
    }
    if (!data) {
      return { draft: null, conflict: true };
    }

    const parsed = await getNewsletterDraftForAdmin(String(data.id));
    return { draft: parsed.draft, conflict: false };
  };

  let result = await attempt(args.target);
  if (result.draft) return { ok: true, draft: result.draft };
  if (result.readError) {
    return { ok: false, status: 503, error: result.readError };
  }
  if (!result.conflict) {
    return { ok: false, status: 404, error: 'Fant ikke nyhetsbrevutkastet.' };
  }

  const reloaded = await reloadNewsletterWithRaw(args.target.id);
  if ('error' in reloaded) {
    return { ok: false, status: 503, error: reloaded.error };
  }
  if (!isOpenWeeklyNewsletterAppendTarget(reloaded)) {
    return {
      ok: false,
      status: 409,
      error: 'Nyhetsbrevutkastet er ikke lenger åpent for endring.',
    };
  }

  result = await attempt({
    id: reloaded.id,
    updatedAt: reloaded.updatedAt,
    workflowStatus: reloaded.workflowStatus,
    scheduledAt: reloaded.scheduledAt,
    listmonkCampaignRef: reloaded.listmonkCampaignRef,
  });

  if (result.draft) return { ok: true, draft: result.draft };
  return {
    ok: false,
    status: 409,
    error: 'Nyhetsbrevutkastet ble endret av noen andre — prøv igjen.',
  };
}