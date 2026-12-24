import { requireAdmin } from '@/lib/admin/gate';
import { loadPublishingStudioCapabilities } from '@/lib/admin/publishing-studio/integration-status';
import {
  newsletterDraftCreateSchema,
  newsletterDraftPatchSchema,
  sanitizeSomeHashtagsInput,
  someDraftCreateSchema,
  someDraftPatchSchema,
} from '@/lib/admin/publishing-studio/schemas';
import {
  createNewsletterDraftForAdmin,
  createSomeDraftForAdmin,
  getNewsletterDraftForAdmin,
  getSomeDraftForAdmin,
  listNewsletterDraftsForAdmin,
  listSomeDraftsForAdmin,
  updateNewsletterDraftForAdmin,
  updateSomeDraftForAdmin,
} from '@/lib/admin/publishing-studio/service';

export type PublishingStudioApiDeps = {
  requireAdmin: typeof requireAdmin;
  serviceRoleConfigured: () => boolean;
  capabilities: typeof loadPublishingStudioCapabilities;
  listSome: typeof listSomeDraftsForAdmin;
  getSome: typeof getSomeDraftForAdmin;
  createSome: typeof createSomeDraftForAdmin;
  updateSome: typeof updateSomeDraftForAdmin;
  listNewsletter: typeof listNewsletterDraftsForAdmin;
  getNewsletter: typeof getNewsletterDraftForAdmin;
  createNewsletter: typeof createNewsletterDraftForAdmin;
  updateNewsletter: typeof updateNewsletterDraftForAdmin;
};

export const publishingStudioApiDeps: PublishingStudioApiDeps = {
  requireAdmin,
  serviceRoleConfigured: () => Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()),
  capabilities: loadPublishingStudioCapabilities,
  listSome: listSomeDraftsForAdmin,
  getSome: getSomeDraftForAdmin,
  createSome: createSomeDraftForAdmin,
  updateSome: updateSomeDraftForAdmin,
  listNewsletter: listNewsletterDraftsForAdmin,
  getNewsletter: getNewsletterDraftForAdmin,
  createNewsletter: createNewsletterDraftForAdmin,
  updateNewsletter: updateNewsletterDraftForAdmin,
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

export async function handlePublishingStudioCapabilitiesGet(
  deps: PublishingStudioApiDeps = publishingStudioApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  const capabilities = deps.capabilities();
  return {
    status: 200,
    body: {
      capabilities,
    },
  };
}

export async function handleSomeDraftsGet(
  deps: PublishingStudioApiDeps = publishingStudioApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  if (!deps.serviceRoleConfigured()) {
    return storageUnavailable();
  }
  const { drafts, tableMissing } = await deps.listSome();
  return { status: 200, body: { drafts, tableMissing, capabilities: deps.capabilities().some } };
}

export async function handleSomeDraftsPost(
  request: Request,
  deps: PublishingStudioApiDeps = publishingStudioApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  if (!deps.serviceRoleConfigured()) {
    return storageUnavailable();
  }

  const parsedJson = await parseJson(request);
  if (!parsedJson.ok) {
    return { status: 400, body: { error: 'Ugyldig JSON' } };
  }

  const parsed = someDraftCreateSchema.safeParse(parsedJson.data);
  if (!parsed.success) {
    return { status: 400, body: { error: 'Ugyldig utkast' } };
  }

  const payload = {
    ...parsed.data,
    hashtags: sanitizeSomeHashtagsInput(parsed.data.hashtags),
  };

  const { draft, tableMissing } = await deps.createSome(payload, auth.userId);
  if (tableMissing) {
    return { status: 503, body: { error: 'Database-tabellen for SoMe-utkast mangler ennå.' } };
  }
  if (!draft) {
    return { status: 500, body: { error: 'Kunne ikke lagre SoMe-utkastet.' } };
  }
  return { status: 201, body: { draft } };
}

export async function handleSomeDraftGet(
  id: string,
  deps: PublishingStudioApiDeps = publishingStudioApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  if (!deps.serviceRoleConfigured()) {
    return storageUnavailable();
  }
  const { draft, tableMissing } = await deps.getSome(id);
  if (tableMissing) {
    return { status: 503, body: { error: 'Database-tabellen for SoMe-utkast mangler ennå.' } };
  }
  if (!draft) {
    return { status: 404, body: { error: 'SoMe-utkastet ble ikke funnet.' } };
  }
  return { status: 200, body: { draft } };
}

export async function handleSomeDraftPatch(
  id: string,
  request: Request,
  deps: PublishingStudioApiDeps = publishingStudioApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  if (!deps.serviceRoleConfigured()) {
    return storageUnavailable();
  }

  const parsedJson = await parseJson(request);
  if (!parsedJson.ok) {
    return { status: 400, body: { error: 'Ugyldig JSON' } };
  }

  const parsed = someDraftPatchSchema.safeParse(parsedJson.data);
  if (!parsed.success) {
    return { status: 400, body: { error: 'Ugyldig oppdatering' } };
  }

  const patch: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.hashtags) {
    patch.hashtags = sanitizeSomeHashtagsInput(parsed.data.hashtags);
  }

  const { draft, tableMissing } = await deps.updateSome(id, patch, auth.userId);
  if (tableMissing) {
    return { status: 503, body: { error: 'Database-tabellen for SoMe-utkast mangler ennå.' } };
  }
  if (!draft) {
    return { status: 404, body: { error: 'SoMe-utkastet ble ikke funnet.' } };
  }
  return { status: 200, body: { draft } };
}

export async function handleNewsletterDraftsGet(
  deps: PublishingStudioApiDeps = publishingStudioApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  if (!deps.serviceRoleConfigured()) {
    return storageUnavailable();
  }
  const { drafts, tableMissing } = await deps.listNewsletter();
  return {
    status: 200,
    body: { drafts, tableMissing, capabilities: deps.capabilities().newsletter },
  };
}

export async function handleNewsletterDraftsPost(
  request: Request,
  deps: PublishingStudioApiDeps = publishingStudioApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  if (!deps.serviceRoleConfigured()) {
    return storageUnavailable();
  }

  const parsedJson = await parseJson(request);
  if (!parsedJson.ok) {
    return { status: 400, body: { error: 'Ugyldig JSON' } };
  }

  const parsed = newsletterDraftCreateSchema.safeParse(parsedJson.data);
  if (!parsed.success) {
    return { status: 400, body: { error: 'Ugyldig nyhetsbrev-utkast' } };
  }

  const { draft, tableMissing } = await deps.createNewsletter(parsed.data, auth.userId);
  if (tableMissing) {
    return {
      status: 503,
      body: { error: 'Database-tabellen for nyhetsbrev-utkast mangler ennå.' },
    };
  }
  if (!draft) {
    return { status: 500, body: { error: 'Kunne ikke lagre nyhetsbrev-utkastet.' } };
  }
  return { status: 201, body: { draft } };
}

export async function handleNewsletterDraftGet(
  id: string,
  deps: PublishingStudioApiDeps = publishingStudioApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  if (!deps.serviceRoleConfigured()) {
    return storageUnavailable();
  }
  const { draft, tableMissing } = await deps.getNewsletter(id);
  if (tableMissing) {
    return {
      status: 503,
      body: { error: 'Database-tabellen for nyhetsbrev-utkast mangler ennå.' },
    };
  }
  if (!draft) {
    return { status: 404, body: { error: 'Nyhetsbrev-utkastet ble ikke funnet.' } };
  }
  return { status: 200, body: { draft } };
}

export async function handleNewsletterDraftPatch(
  id: string,
  request: Request,
  deps: PublishingStudioApiDeps = publishingStudioApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  if (!deps.serviceRoleConfigured()) {
    return storageUnavailable();
  }

  const parsedJson = await parseJson(request);
  if (!parsedJson.ok) {
    return { status: 400, body: { error: 'Ugyldig JSON' } };
  }

  const parsed = newsletterDraftPatchSchema.safeParse(parsedJson.data);
  if (!parsed.success) {
    return { status: 400, body: { error: 'Ugyldig oppdatering' } };
  }

  const { draft, tableMissing } = await deps.updateNewsletter(id, parsed.data, auth.userId);
  if (tableMissing) {
    return {
      status: 503,
      body: { error: 'Database-tabellen for nyhetsbrev-utkast mangler ennå.' },
    };
  }
  if (!draft) {
    return { status: 404, body: { error: 'Nyhetsbrev-utkastet ble ikke funnet.' } };
  }
  return { status: 200, body: { draft } };
}