import { requireAdmin } from '@/lib/admin/gate';
import {
  createGlossaryTerm,
  deleteGlossaryTerm,
  listGlossaryTermsForAdmin,
  updateGlossaryTerm,
} from '@/lib/admin/glossary/service';
import { revalidatePoliticalGlossaryCache } from '@/lib/glossary/revalidate-public';
import {
  glossaryAdminListQuerySchema,
  glossaryTermCreateSchema,
  glossaryTermUpdateSchema,
} from '@/lib/glossary/schemas';

type AdminAuth = Awaited<ReturnType<typeof requireAdmin>>;
type JsonBody = Record<string, unknown>;

export type AdminGlossaryApiDeps = {
  requireAdmin: () => Promise<AdminAuth>;
  listGlossaryTermsForAdmin: typeof listGlossaryTermsForAdmin;
  createGlossaryTerm: typeof createGlossaryTerm;
  updateGlossaryTerm: typeof updateGlossaryTerm;
  deleteGlossaryTerm: typeof deleteGlossaryTerm;
  revalidate: () => void;
  serviceRoleConfigured: () => boolean;
};

export const adminGlossaryApiDeps: AdminGlossaryApiDeps = {
  requireAdmin,
  listGlossaryTermsForAdmin,
  createGlossaryTerm,
  updateGlossaryTerm,
  deleteGlossaryTerm,
  revalidate: revalidatePoliticalGlossaryCache,
  serviceRoleConfigured: () => Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()),
};

function gateResponse(auth: AdminAuth): { status: number; body: JsonBody } | null {
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }
  return null;
}

export async function handleAdminGlossaryGet(
  request: Request,
  deps: AdminGlossaryApiDeps = adminGlossaryApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  const denied = gateResponse(auth);
  if (denied) return denied;

  if (!deps.serviceRoleConfigured()) {
    return { status: 503, body: { error: 'Serveren er ikke konfigurert' } };
  }

  const url = new URL(request.url);
  const parsed = glossaryAdminListQuerySchema.safeParse({
    q: url.searchParams.get('q') ?? undefined,
    category: url.searchParams.get('category') ?? undefined,
    active: url.searchParams.get('active') ?? undefined,
  });

  if (!parsed.success) {
    return { status: 400, body: { error: 'Ugyldig forespørsel' } };
  }

  try {
    const items = await deps.listGlossaryTermsForAdmin(parsed.data);
    return { status: 200, body: { items } };
  } catch {
    return { status: 500, body: { error: 'Kunne ikke hente begreper.' } };
  }
}

export async function handleAdminGlossaryPost(
  request: Request,
  deps: AdminGlossaryApiDeps = adminGlossaryApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  const denied = gateResponse(auth);
  if (denied) return denied;

  if (!deps.serviceRoleConfigured()) {
    return { status: 503, body: { error: 'Serveren er ikke konfigurert' } };
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return { status: 400, body: { error: 'Ugyldig JSON' } };
  }

  const parsed = glossaryTermCreateSchema.safeParse(raw);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? 'Ugyldig forespørsel';
    return { status: 400, body: { error: message } };
  }

  try {
    const item = await deps.createGlossaryTerm(parsed.data);
    deps.revalidate();
    return { status: 201, body: { item } };
  } catch (error) {
    const message = (error as { code?: string }).code === '23505' ? 'Slug finnes allerede' : 'Kunne ikke opprette begrep.';
    return { status: message.includes('Slug') ? 409 : 500, body: { error: message } };
  }
}

export async function handleAdminGlossaryPatch(
  request: Request,
  id: string,
  deps: AdminGlossaryApiDeps = adminGlossaryApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  const denied = gateResponse(auth);
  if (denied) return denied;

  if (!deps.serviceRoleConfigured()) {
    return { status: 503, body: { error: 'Serveren er ikke konfigurert' } };
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return { status: 400, body: { error: 'Ugyldig JSON' } };
  }

  const parsed = glossaryTermUpdateSchema.safeParse(raw);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? 'Ugyldig forespørsel';
    return { status: 400, body: { error: message } };
  }

  try {
    const item = await deps.updateGlossaryTerm(id, parsed.data);
    deps.revalidate();
    return { status: 200, body: { item } };
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === 'PGRST116') {
      return { status: 404, body: { error: 'Begrepet ble ikke funnet' } };
    }
    if (code === '23505') {
      return { status: 409, body: { error: 'Slug finnes allerede' } };
    }
    return { status: 500, body: { error: 'Kunne ikke oppdatere begrep.' } };
  }
}

export async function handleAdminGlossaryDelete(
  id: string,
  deps: AdminGlossaryApiDeps = adminGlossaryApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  const denied = gateResponse(auth);
  if (denied) return denied;

  if (!deps.serviceRoleConfigured()) {
    return { status: 503, body: { error: 'Serveren er ikke konfigurert' } };
  }

  try {
    await deps.deleteGlossaryTerm(id);
    deps.revalidate();
    return { status: 200, body: { ok: true } };
  } catch {
    return { status: 500, body: { error: 'Kunne ikke slette begrep.' } };
  }
}