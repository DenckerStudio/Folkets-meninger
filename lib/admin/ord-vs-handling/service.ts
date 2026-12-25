import { logPostgrestError } from '@/lib/admin/postgrest-error';
import {
  buildOrdVsHandlingFactReceipt,
  type OrdVsHandlingInternalFactReceipt,
} from '@/lib/admin/ord-vs-handling/fact-receipt';
import type {
  OrdVsHandlingDraftRow,
  OrdVsHandlingFormPayload,
} from '@/lib/admin/ord-vs-handling/types';
import {
  normalizeOrdVsHandlingForm,
  validateOrdVsHandlingForm,
} from '@/lib/admin/ord-vs-handling/validation';
import { getServiceSupabase } from '@/lib/supabase';

const TABLE = 'ord_vs_handling_drafts';

const SELECT =
  'id, workflow_status, working_title, form_payload, internal_fact_receipt, cms_post_id, cms_slug, created_at, updated_at';

function isTableMissing(error: { code?: string; message?: string }): boolean {
  return error.code === '42P01' || Boolean(error.message?.includes('does not exist'));
}

function parseRow(raw: Record<string, unknown>): OrdVsHandlingDraftRow | null {
  const form = normalizeOrdVsHandlingForm(raw.form_payload);
  if (!form) return null;
  const receipt =
    raw.internal_fact_receipt &&
    typeof raw.internal_fact_receipt === 'object' &&
    !Array.isArray(raw.internal_fact_receipt)
      ? (raw.internal_fact_receipt as Record<string, unknown>)
      : {};

  return {
    id: String(raw.id),
    workflowStatus: 'draft',
    workingTitle: String(raw.working_title ?? form.workingTitle),
    formPayload: form,
    internalFactReceipt: receipt,
    cmsPostId: typeof raw.cms_post_id === 'string' ? raw.cms_post_id : null,
    cmsSlug: typeof raw.cms_slug === 'string' ? raw.cms_slug : null,
    updatedAt: String(raw.updated_at ?? ''),
    createdAt: String(raw.created_at ?? ''),
  };
}

export async function listOrdVsHandlingDraftsForAdmin(): Promise<{
  drafts: OrdVsHandlingDraftRow[];
  tableMissing: boolean;
}> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from(TABLE)
    .select(SELECT)
    .order('updated_at', { ascending: false })
    .limit(100);

  if (error) {
    logPostgrestError('[admin/ord-vs-handling] list', error);
    return { drafts: [], tableMissing: isTableMissing(error) };
  }

  const drafts = (data ?? [])
    .map((row) => parseRow(row as Record<string, unknown>))
    .filter((row): row is OrdVsHandlingDraftRow => row !== null);
  return { drafts, tableMissing: false };
}

export async function getOrdVsHandlingDraftForAdmin(id: string): Promise<{
  draft: OrdVsHandlingDraftRow | null;
  tableMissing: boolean;
}> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from(TABLE)
    .select(SELECT)
    .eq('id', id)
    .maybeSingle();

  if (error) {
    logPostgrestError('[admin/ord-vs-handling] get', error);
    return { draft: null, tableMissing: isTableMissing(error) };
  }
  if (!data) return { draft: null, tableMissing: false };
  return { draft: parseRow(data as Record<string, unknown>), tableMissing: false };
}

export type SaveOrdVsHandlingDraftResult =
  | {
      ok: true;
      draft: OrdVsHandlingDraftRow;
      validation: ReturnType<typeof validateOrdVsHandlingForm>;
      factReceipt: OrdVsHandlingInternalFactReceipt;
    }
  | {
      ok: false;
      reason: 'invalid_form' | 'validation_failed' | 'storage_error' | 'table_missing';
      validation?: ReturnType<typeof validateOrdVsHandlingForm>;
      tableMissing?: boolean;
    };

function prepareValidatedForm(
  form: OrdVsHandlingFormPayload,
):
  | {
      ok: true;
      validation: ReturnType<typeof validateOrdVsHandlingForm>;
      factReceipt: OrdVsHandlingInternalFactReceipt;
    }
  | {
      ok: false;
      reason: 'validation_failed';
      validation: ReturnType<typeof validateOrdVsHandlingForm>;
    } {
  const validation = validateOrdVsHandlingForm(form);
  const factReceipt = buildOrdVsHandlingFactReceipt(form, validation);
  if (!validation.ok) {
    return {
      ok: false,
      reason: 'validation_failed',
      validation,
    };
  }
  return { ok: true, validation, factReceipt };
}

export async function createOrdVsHandlingDraftForAdmin(
  rawForm: unknown,
  actorUserId: string,
): Promise<SaveOrdVsHandlingDraftResult> {
  const form = normalizeOrdVsHandlingForm(rawForm);
  if (!form) return { ok: false, reason: 'invalid_form' };

  const prepared = prepareValidatedForm(form);
  if (!prepared.ok) return prepared;
  const { validation, factReceipt } = prepared;

  const service = getServiceSupabase();
  const { data, error } = await service
    .from(TABLE)
    .insert({
      working_title: form.workingTitle,
      form_payload: form,
      internal_fact_receipt: factReceipt,
      workflow_status: 'draft',
      created_by: actorUserId,
      updated_by: actorUserId,
    })
    .select(SELECT)
    .single();

  if (error) {
    logPostgrestError('[admin/ord-vs-handling] create', error);
    if (isTableMissing(error)) return { ok: false, reason: 'table_missing', tableMissing: true };
    return { ok: false, reason: 'storage_error', validation };
  }

  const draft = parseRow(data as Record<string, unknown>);
  if (!draft) return { ok: false, reason: 'storage_error', validation };
  return { ok: true, draft, validation, factReceipt };
}

export async function updateOrdVsHandlingDraftForAdmin(
  id: string,
  rawForm: unknown,
  actorUserId: string,
): Promise<SaveOrdVsHandlingDraftResult> {
  const form = normalizeOrdVsHandlingForm(rawForm);
  if (!form) return { ok: false, reason: 'invalid_form' };

  const prepared = prepareValidatedForm(form);
  if (!prepared.ok) return prepared;
  const { validation, factReceipt } = prepared;

  const service = getServiceSupabase();
  const { data, error } = await service
    .from(TABLE)
    .update({
      working_title: form.workingTitle,
      form_payload: form,
      internal_fact_receipt: factReceipt,
      updated_by: actorUserId,
    })
    .eq('id', id)
    .select(SELECT)
    .maybeSingle();

  if (error) {
    logPostgrestError('[admin/ord-vs-handling] update', error);
    if (isTableMissing(error)) return { ok: false, reason: 'table_missing', tableMissing: true };
    return { ok: false, reason: 'storage_error', validation };
  }
  if (!data) return { ok: false, reason: 'storage_error', validation };

  const draft = parseRow(data as Record<string, unknown>);
  if (!draft) return { ok: false, reason: 'storage_error', validation };
  return { ok: true, draft, validation, factReceipt };
}

export async function attachOrdVsHandlingCmsDraft(
  id: string,
  cmsPostId: string,
  cmsSlug: string,
  actorUserId: string,
): Promise<{ ok: boolean; draft: OrdVsHandlingDraftRow | null; tableMissing: boolean }> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from(TABLE)
    .update({
      cms_post_id: cmsPostId,
      cms_slug: cmsSlug,
      updated_by: actorUserId,
    })
    .eq('id', id)
    .select(SELECT)
    .maybeSingle();

  if (error) {
    logPostgrestError('[admin/ord-vs-handling] attach cms', error);
    return { ok: false, draft: null, tableMissing: isTableMissing(error) };
  }
  return {
    ok: Boolean(data),
    draft: data ? parseRow(data as Record<string, unknown>) : null,
    tableMissing: false,
  };
}