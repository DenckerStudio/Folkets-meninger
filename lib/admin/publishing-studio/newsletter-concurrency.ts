import 'server-only';

import { logPostgrestError } from '@/lib/admin/postgrest-error';
import {
  getNewsletterDraftForAdmin,
  type NewsletterDraftRow,
} from '@/lib/admin/publishing-studio/service';
import { isNewsletterWorkflowOpenForContentPatch } from '@/lib/admin/publishing-studio/newsletter-draft-target';
import { getServiceSupabase } from '@/lib/supabase';

const NEWSLETTER_SELECT =
  'id, workflow_status, draft_name, subject, preheader, intro_text, body_html, weekly_sources, items, scheduled_at, listmonk_campaign_ref, generation_fingerprint, internal_fact_receipt, created_at, updated_at';

export type NewsletterDraftWithRawItems = NewsletterDraftRow & { itemsRaw: unknown };

async function reloadNewsletterWithRaw(id: string): Promise<NewsletterDraftWithRawItems | null> {
  const reload = await getNewsletterDraftForAdmin(id);
  if (!reload.draft) return null;
  const service = getServiceSupabase();
  const { data } = await service
    .from('publishing_newsletter_drafts')
    .select('items')
    .eq('id', id)
    .maybeSingle();
  return { ...reload.draft, itemsRaw: data?.items ?? [] };
}

export async function patchNewsletterDraftOptimistic(args: {
  target: { id: string; updatedAt: string; workflowStatus: string };
  actorUserId: string;
  buildPatch: (fresh: NewsletterDraftWithRawItems) => Record<string, unknown> | null;
  /** Når buildPatch returnerer null: ingen DB-skriving, men returner gjeldende rad. */
  idempotentNoOp?: boolean;
  /** Tillat å lukke et åpent utkast (f.eks. konsumere holding ved ukentlig ingest). */
  allowCloseToStatus?: 'avvist';
}): Promise<
  | { ok: true; draft: NewsletterDraftRow }
  | { ok: false; status: 409 | 404; error: string }
> {
  const attempt = async (row: {
    id: string;
    updatedAt: string;
    workflowStatus: string;
  }): Promise<{ draft: NewsletterDraftRow | null; conflict: boolean }> => {
    const fresh = await reloadNewsletterWithRaw(row.id);
    if (!fresh) return { draft: null, conflict: false };
    if (fresh.updatedAt !== row.updatedAt || fresh.workflowStatus !== row.workflowStatus) {
      return { draft: null, conflict: true };
    }
    if (!isNewsletterWorkflowOpenForContentPatch(fresh.workflowStatus)) {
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
    const closingToAvvist =
      args.allowCloseToStatus === 'avvist' && safePatch.workflow_status === 'avvist';

    if (
      safePatch.workflow_status !== undefined &&
      !isNewsletterWorkflowOpenForContentPatch(String(safePatch.workflow_status)) &&
      !closingToAvvist
    ) {
      delete safePatch.workflow_status;
    }

    if (!closingToAvvist) {
      if (
        fresh.workflowStatus === 'godkjent' ||
        fresh.workflowStatus === 'avvist' ||
        fresh.workflowStatus === 'scheduled'
      ) {
        return { draft: null, conflict: true };
      }
    } else if (!isNewsletterWorkflowOpenForContentPatch(fresh.workflowStatus)) {
      return { draft: null, conflict: true };
    }

    const service = getServiceSupabase();
    const { data, error } = await service
      .from('publishing_newsletter_drafts')
      .update({
        ...safePatch,
        updated_by: args.actorUserId,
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
  if (!result.conflict) {
    return { ok: false, status: 404, error: 'Fant ikke nyhetsbrevutkastet.' };
  }

  const reloaded = await reloadNewsletterWithRaw(args.target.id);
  if (!reloaded || !isNewsletterWorkflowOpenForContentPatch(reloaded.workflowStatus)) {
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
  });

  if (result.draft) return { ok: true, draft: result.draft };
  return {
    ok: false,
    status: 409,
    error: 'Nyhetsbrevutkastet ble endret av noen andre — prøv igjen.',
  };
}