import { requireAdmin } from '@/lib/admin/gate';
import { assessOrdVsHandlingApprovalReadiness } from '@/lib/admin/ord-vs-handling/approval-gate';
import { exportOrdVsHandlingToCmsDraft } from '@/lib/admin/ord-vs-handling/cms-export';
import { verifyOrdVsHandlingIngestAuth } from '@/lib/admin/ord-vs-handling/ingest-auth';
import { ordVsHandlingDraftBodySchema } from '@/lib/admin/ord-vs-handling/schemas';
import {
  attachOrdVsHandlingCmsDraft,
  createOrdVsHandlingDraftForAdmin,
  getOrdVsHandlingDraftForAdmin,
  ingestOrdVsHandlingDraftFromN8n,
  listOrdVsHandlingDraftsForAdmin,
  markOrdVsHandlingDraftApprovedForAdmin,
  rejectOrdVsHandlingDraftForAdmin,
  updateOrdVsHandlingDraftForAdmin,
} from '@/lib/admin/ord-vs-handling/service';
import {
  buildOrdVsHandlingFactReceipt,
  factReceiptToCmsString,
} from '@/lib/admin/ord-vs-handling/fact-receipt';
import { buildOrdVsHandlingArticleMarkdown } from '@/lib/admin/ord-vs-handling/markdown-export';
import {
  normalizeOrdVsHandlingForm,
  validateOrdVsHandlingForm,
} from '@/lib/admin/ord-vs-handling/validation';
import { isCmsConfigured } from '@/lib/cms/payload-client';

export type OrdVsHandlingApiDeps = {
  requireAdmin: typeof requireAdmin;
  serviceRoleConfigured: () => boolean;
  isCmsConfigured: () => boolean;
  list: typeof listOrdVsHandlingDraftsForAdmin;
  get: typeof getOrdVsHandlingDraftForAdmin;
  create: typeof createOrdVsHandlingDraftForAdmin;
  update: typeof updateOrdVsHandlingDraftForAdmin;
  attachCms: typeof attachOrdVsHandlingCmsDraft;
  exportCms: typeof exportOrdVsHandlingToCmsDraft;
  ingest: typeof ingestOrdVsHandlingDraftFromN8n;
  reject: typeof rejectOrdVsHandlingDraftForAdmin;
  markApproved: typeof markOrdVsHandlingDraftApprovedForAdmin;
};

export const ordVsHandlingApiDeps: OrdVsHandlingApiDeps = {
  requireAdmin,
  serviceRoleConfigured: () => Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()),
  isCmsConfigured,
  list: listOrdVsHandlingDraftsForAdmin,
  get: getOrdVsHandlingDraftForAdmin,
  create: createOrdVsHandlingDraftForAdmin,
  update: updateOrdVsHandlingDraftForAdmin,
  attachCms: attachOrdVsHandlingCmsDraft,
  exportCms: exportOrdVsHandlingToCmsDraft,
  ingest: ingestOrdVsHandlingDraftFromN8n,
  reject: rejectOrdVsHandlingDraftForAdmin,
  markApproved: markOrdVsHandlingDraftApprovedForAdmin,
};

type JsonBody = Record<string, unknown>;

async function parseJson(request: Request): Promise<{ ok: true; data: unknown } | { ok: false }> {
  try {
    return { ok: true, data: await request.json() };
  } catch {
    return { ok: false };
  }
}

function storageUnavailable(): { status: number; body: JsonBody } {
  return {
    status: 503,
    body: { error: 'Utkastlagring er ikke konfigurert i dette miljøet.' },
  };
}

export async function handleOrdVsHandlingCapabilitiesGet(
  deps: OrdVsHandlingApiDeps = ordVsHandlingApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  return {
    status: 200,
    body: {
      cmsConfigured: deps.isCmsConfigured(),
      storageConfigured: deps.serviceRoleConfigured(),
      draftOnly: true,
    },
  };
}

export async function handleOrdVsHandlingDraftsGet(
  deps: OrdVsHandlingApiDeps = ordVsHandlingApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  if (!deps.serviceRoleConfigured()) {
    return storageUnavailable();
  }
  const { drafts, tableMissing } = await deps.list();
  return {
    status: 200,
    body: {
      drafts,
      tableMissing,
      cmsConfigured: deps.isCmsConfigured(),
    },
  };
}

export async function handleOrdVsHandlingDraftsPost(
  request: Request,
  deps: OrdVsHandlingApiDeps = ordVsHandlingApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  if (!deps.serviceRoleConfigured()) {
    return storageUnavailable();
  }

  const parsed = await parseJson(request);
  if (!parsed.ok) {
    return { status: 400, body: { error: 'Ugyldig JSON.' } };
  }

  const body = ordVsHandlingDraftBodySchema.safeParse(parsed.data);
  if (!body.success) {
    return { status: 400, body: { error: 'Ugyldig skjema.' } };
  }

  const result = await deps.create(body.data.form, auth.userId);
  if (!result.ok) {
    if (result.reason === 'table_missing') {
      return { status: 503, body: { error: 'Database-tabellen finnes ikke ennå i miljøet.' } };
    }
    if (result.reason === 'validation_failed' && result.validation) {
      return {
        status: 422,
        body: {
          error: 'Validering feilet — rett feltene og prøv igjen.',
          validation: result.validation,
        },
      };
    }
    return { status: 400, body: { error: 'Kunne ikke lagre utkast.' } };
  }

  return {
    status: 201,
    body: {
      ok: true,
      draft: result.draft,
      validation: result.validation,
      factReceipt: result.factReceipt,
      markdown: buildOrdVsHandlingArticleMarkdown(result.draft.formPayload),
      factReceiptJson: factReceiptToCmsString(result.factReceipt),
    },
  };
}

export async function handleOrdVsHandlingDraftGet(
  id: string,
  deps: OrdVsHandlingApiDeps = ordVsHandlingApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  if (!deps.serviceRoleConfigured()) {
    return storageUnavailable();
  }
  const { draft, tableMissing } = await deps.get(id);
  if (tableMissing) {
    return { status: 503, body: { error: 'Database-tabellen finnes ikke ennå i miljøet.' } };
  }
  if (!draft) {
    return { status: 404, body: { error: 'Utkastet finnes ikke.' } };
  }
  return { status: 200, body: { draft } };
}

export async function handleOrdVsHandlingDraftPatch(
  id: string,
  request: Request,
  deps: OrdVsHandlingApiDeps = ordVsHandlingApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  if (!deps.serviceRoleConfigured()) {
    return storageUnavailable();
  }

  const parsed = await parseJson(request);
  if (!parsed.ok) {
    return { status: 400, body: { error: 'Ugyldig JSON.' } };
  }
  const record =
    parsed.data && typeof parsed.data === 'object' && !Array.isArray(parsed.data)
      ? (parsed.data as Record<string, unknown>)
      : null;
  if (!record?.form) {
    return { status: 400, body: { error: 'Mangler skjemadata.' } };
  }

  const result = await deps.update(id, record.form, auth.userId);
  if (!result.ok) {
    if (result.reason === 'validation_failed' && result.validation) {
      return {
        status: 422,
        body: {
          error: 'Validering feilet — rett feltene og prøv igjen.',
          validation: result.validation,
        },
      };
    }
    if (result.reason === 'table_missing') {
      return { status: 503, body: { error: 'Database-tabellen finnes ikke ennå i miljøet.' } };
    }
    return { status: 400, body: { error: 'Kunne ikke oppdatere utkast.' } };
  }

  return {
    status: 200,
    body: {
      ok: true,
      draft: result.draft,
      validation: result.validation,
      factReceipt: result.factReceipt,
      markdown: buildOrdVsHandlingArticleMarkdown(result.draft.formPayload),
      factReceiptJson: factReceiptToCmsString(result.factReceipt),
    },
  };
}

/** Validering uten lagring (forhåndssjekk i UI). */
export async function handleOrdVsHandlingValidatePost(
  request: Request,
  deps: OrdVsHandlingApiDeps = ordVsHandlingApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  const parsed = await parseJson(request);
  if (!parsed.ok) {
    return { status: 400, body: { error: 'Ugyldig JSON.' } };
  }
  const record =
    parsed.data && typeof parsed.data === 'object' && !Array.isArray(parsed.data)
      ? (parsed.data as Record<string, unknown>)
      : null;
  const form = normalizeOrdVsHandlingForm(record?.form);
  if (!form) {
    return { status: 400, body: { error: 'Ugyldig skjema.' } };
  }
  const validation = validateOrdVsHandlingForm(form);
  const factReceipt = buildOrdVsHandlingFactReceipt(form, validation);
  return {
    status: 200,
    body: {
      validation,
      factReceipt,
      markdown: buildOrdVsHandlingArticleMarkdown(form),
      factReceiptJson: factReceiptToCmsString(factReceipt),
      cmsConfigured: deps.isCmsConfigured(),
    },
  };
}

export async function handleOrdVsHandlingIngestPost(
  request: Request,
  deps: OrdVsHandlingApiDeps = ordVsHandlingApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = verifyOrdVsHandlingIngestAuth(request);
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  if (!deps.serviceRoleConfigured()) {
    return storageUnavailable();
  }

  const parsed = await parseJson(request);
  if (!parsed.ok) {
    return { status: 400, body: { error: 'Ugyldig JSON.' } };
  }

  const record =
    parsed.data && typeof parsed.data === 'object' && !Array.isArray(parsed.data)
      ? (parsed.data as Record<string, unknown>)
      : null;
  const formRaw = record?.form ?? record;
  const result = await deps.ingest(formRaw);
  if (!result.ok) {
    if (result.reason === 'table_missing') {
      return { status: 503, body: { error: 'Database-tabellen finnes ikke ennå i miljøet.' } };
    }
    if (result.reason === 'validation_failed' && result.validation) {
      return {
        status: 422,
        body: { error: 'Validering feilet — payload avvist.', validation: result.validation },
      };
    }
    return { status: 400, body: { error: 'Kunne ikke lagre inntak fra n8n.' } };
  }

  return {
    status: result.created ? 201 : 200,
    body: {
      ok: true,
      created: result.created,
      draft: result.draft,
      validation: result.validation,
      factReceipt: result.factReceipt,
    },
  };
}

export async function handleOrdVsHandlingDraftApprovePost(
  id: string,
  deps: OrdVsHandlingApiDeps = ordVsHandlingApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }

  const { draft, tableMissing } = await deps.get(id);
  if (tableMissing) {
    return { status: 503, body: { error: 'Database-tabellen finnes ikke ennå i miljøet.' } };
  }
  if (!draft) {
    return { status: 404, body: { error: 'Utkastet finnes ikke.' } };
  }
  if (draft.workflowStatus === 'avvist') {
    return { status: 409, body: { error: 'Avviste utkast kan ikke godkjennes uten redigering.' } };
  }

  const readiness = assessOrdVsHandlingApprovalReadiness(draft.formPayload);
  if (!readiness.canApprove) {
    return {
      status: 422,
      body: {
        error: 'Godkjenning er blokkert til obligatoriske sjekker er utført.',
        blockers: readiness.blockers,
        validation: readiness.validation,
      },
    };
  }

  const factReceipt = buildOrdVsHandlingFactReceipt(draft.formPayload, readiness.validation);
  const exported = await deps.exportCms({ form: draft.formPayload, factReceipt });

  if (!exported.ok) {
    return {
      status: exported.status,
      body: {
        error: exported.error,
        markdown: exported.markdown,
        factReceiptJson: exported.factReceiptJson,
        cmsConfigured: deps.isCmsConfigured(),
      },
    };
  }

  await deps.attachCms(id, exported.id, exported.slug, auth.userId);
  await deps.markApproved(id, auth.userId, exported.id, exported.slug);

  const { draft: refreshed } = await deps.get(id);

  return {
    status: 200,
    body: {
      ok: true,
      draft: refreshed,
      cms: {
        id: exported.id,
        slug: exported.slug,
        created: exported.created,
        adminUrl: exported.adminUrl,
      },
      draftOnly: true,
    },
  };
}

export async function handleOrdVsHandlingDraftRejectPost(
  id: string,
  request: Request,
  deps: OrdVsHandlingApiDeps = ordVsHandlingApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  if (!deps.serviceRoleConfigured()) {
    return storageUnavailable();
  }

  const parsed = await parseJson(request);
  if (!parsed.ok) {
    return { status: 400, body: { error: 'Ugyldig JSON.' } };
  }
  const record =
    parsed.data && typeof parsed.data === 'object' && !Array.isArray(parsed.data)
      ? (parsed.data as Record<string, unknown>)
      : null;
  const reason = typeof record?.reason === 'string' ? record.reason : '';
  if (reason.trim().length < 8) {
    return { status: 400, body: { error: 'Begrunnelse må ha minst 8 tegn.' } };
  }

  const result = await deps.reject(id, reason, auth.userId);
  if (result.tableMissing) {
    return { status: 503, body: { error: 'Database-tabellen finnes ikke ennå i miljøet.' } };
  }
  if (!result.ok || !result.draft) {
    return { status: 404, body: { error: 'Kunne ikke avvise utkastet.' } };
  }

  return { status: 200, body: { ok: true, draft: result.draft } };
}

export async function handleOrdVsHandlingCmsExportPost(
  id: string,
  deps: OrdVsHandlingApiDeps = ordVsHandlingApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }

  const { draft, tableMissing } = await deps.get(id);
  if (tableMissing) {
    return { status: 503, body: { error: 'Database-tabellen finnes ikke ennå i miljøet.' } };
  }
  if (!draft) {
    return { status: 404, body: { error: 'Utkastet finnes ikke.' } };
  }

  const validation = validateOrdVsHandlingForm(draft.formPayload);
  if (!validation.ok) {
    return {
      status: 422,
      body: { error: 'Utkastet må bestå validering før CMS-eksport.', validation },
    };
  }

  const factReceipt = buildOrdVsHandlingFactReceipt(draft.formPayload, validation);
  const exported = await deps.exportCms({ form: draft.formPayload, factReceipt });

  if (!exported.ok) {
    return {
      status: exported.status,
      body: {
        error: exported.error,
        markdown: exported.markdown,
        factReceiptJson: exported.factReceiptJson,
        cmsConfigured: deps.isCmsConfigured(),
      },
    };
  }

  await deps.attachCms(id, exported.id, exported.slug, auth.userId);

  return {
    status: 200,
    body: {
      ok: true,
      cms: {
        id: exported.id,
        slug: exported.slug,
        created: exported.created,
        adminUrl: exported.adminUrl,
      },
      markdown: exported.markdown,
      factReceiptJson: exported.factReceiptJson,
    },
  };
}