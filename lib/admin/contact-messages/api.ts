import { requireAdmin } from '@/lib/admin/gate';
import {
  adminContactMessageListQuerySchema,
  adminContactMessagePatchSchema,
} from '@/lib/admin/contact-messages/schemas';
import {
  listContactMessagesForAdmin,
  updateContactMessageAdmin,
} from '@/lib/admin/contact-messages/service';

export type AdminContactMessageApiDeps = {
  requireAdmin: typeof requireAdmin;
  list: typeof listContactMessagesForAdmin;
  update: typeof updateContactMessageAdmin;
  serviceRoleConfigured: () => boolean;
};

export const adminContactMessageApiDeps: AdminContactMessageApiDeps = {
  requireAdmin,
  list: listContactMessagesForAdmin,
  update: updateContactMessageAdmin,
  serviceRoleConfigured: () => Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()),
};

type JsonBody = Record<string, unknown>;

export async function handleAdminContactMessageGet(
  request: Request,
  deps: AdminContactMessageApiDeps = adminContactMessageApiDeps,
): Promise<{ status: number; body: JsonBody }> {
  const auth = await deps.requireAdmin();
  if (!auth.ok) {
    return { status: auth.status, body: { error: auth.error } };
  }

  if (!deps.serviceRoleConfigured()) {
    return { status: 503, body: { error: 'Serveren er ikke konfigurert' } };
  }

  const url = new URL(request.url);
  const parsed = adminContactMessageListQuerySchema.safeParse({
    status: url.searchParams.get('status') ?? undefined,
    workflow: url.searchParams.get('workflow') ?? undefined,
    page: url.searchParams.get('page') ?? undefined,
    pageSize: url.searchParams.get('pageSize') ?? undefined,
  });

  if (!parsed.success) {
    return { status: 400, body: { error: 'Ugyldig forespørsel' } };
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
    return { status: 500, body: { error: 'Kunne ikke hente kontaktmeldinger.' } };
  }
}

export async function handleAdminContactMessagePatch(
  request: Request,
  deps: AdminContactMessageApiDeps = adminContactMessageApiDeps,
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

  const parsed = adminContactMessagePatchSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: 400, body: { error: 'Ugyldig forespørsel' } };
  }

  try {
    const updated = await deps.update(parsed.data.id, {
      status: parsed.data.status,
      admin_notes: parsed.data.admin_notes,
    });
    if (!updated) {
      return { status: 404, body: { error: 'Meldingen ble ikke funnet' } };
    }
    return { status: 200, body: { ok: true, item: updated } };
  } catch {
    return { status: 500, body: { error: 'Kunne ikke oppdatere meldingen.' } };
  }
}