import { requireAdmin } from '@/lib/admin/gate';
import {
  adminSiteFeedbackListQuerySchema,
  adminSiteFeedbackPatchSchema,
} from '@/lib/admin/site-feedback/schemas';
import {
  getSiteFeedbackForAdminById,
  listSiteFeedbackForAdmin,
  updateSiteFeedbackStatus,
} from '@/lib/admin/site-feedback/service';

export type AdminSiteFeedbackApiDeps = {
  requireAdmin: typeof requireAdmin;
  list: typeof listSiteFeedbackForAdmin;
  getById: typeof getSiteFeedbackForAdminById;
  updateStatus: typeof updateSiteFeedbackStatus;
  serviceRoleConfigured: () => boolean;
};

export const adminSiteFeedbackApiDeps: AdminSiteFeedbackApiDeps = {
  requireAdmin,
  list: listSiteFeedbackForAdmin,
  getById: getSiteFeedbackForAdminById,
  updateStatus: updateSiteFeedbackStatus,
  serviceRoleConfigured: () => Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()),
};

type JsonBody = Record<string, unknown>;

export async function handleAdminSiteFeedbackGet(
  request: Request,
  deps: AdminSiteFeedbackApiDeps = adminSiteFeedbackApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }

  if (!deps.serviceRoleConfigured()) {
    return { status: 503, body: { error: 'Serveren er ikke konfigurert' } };
  }

  const url = new URL(request.url);
  const parsed = adminSiteFeedbackListQuerySchema.safeParse({
    id: url.searchParams.get('id') ?? undefined,
    status: url.searchParams.get('status') ?? undefined,
    workflow: url.searchParams.get('workflow') ?? undefined,
    category: url.searchParams.get('category') ?? undefined,
    page: url.searchParams.get('page') ?? undefined,
    pageSize: url.searchParams.get('pageSize') ?? undefined,
  });

  if (!parsed.success) {
    return { status: 400, body: { error: 'Ugyldig forespørsel' } };
  }

  if (parsed.data.id) {
    try {
      const item = await deps.getById(parsed.data.id);
      if (!item) {
        return { status: 404, body: { error: 'Innspillet ble ikke funnet' } };
      }
      return { status: 200, body: { item } };
    } catch {
      return { status: 500, body: { error: 'Kunne ikke hente innspillet.' } };
    }
  }

  const page = parsed.data.page ?? 1;
  const pageSize = parsed.data.pageSize ?? 20;

  try {
    const payload = await deps.list({
      ...parsed.data,
      page,
      pageSize,
    });
    return { status: 200, body: payload };
  } catch {
    return { status: 500, body: { error: 'Kunne ikke hente innspill.' } };
  }
}

export async function handleAdminSiteFeedbackPatch(
  request: Request,
  deps: AdminSiteFeedbackApiDeps = adminSiteFeedbackApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }

  if (!deps.serviceRoleConfigured()) {
    return { status: 503, body: { error: 'Serveren er ikke konfigurert' } };
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return { status: 400, body: { error: 'Ugyldig JSON' } };
  }

  const parsed = adminSiteFeedbackPatchSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: 400, body: { error: 'Ugyldig forespørsel' } };
  }

  try {
    const updated = await deps.updateStatus(parsed.data.id, parsed.data.status, auth.userId);
    if (!updated) {
      return { status: 404, body: { error: 'Innspillet ble ikke funnet' } };
    }
    return { status: 200, body: { ok: true, item: updated } };
  } catch {
    return { status: 500, body: { error: 'Kunne ikke oppdatere innspillet.' } };
  }
}