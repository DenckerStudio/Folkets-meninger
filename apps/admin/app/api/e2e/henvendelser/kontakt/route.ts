import { NextResponse } from 'next/server';
import { z } from 'zod';
import { CONTACT_MESSAGE_STATUSES } from '@/lib/admin/contact-messages/constants';
import { isHenvendelserE2eMode } from '@/lib/admin/henvendelser/e2e-mode';
import { e2eListKontakt, e2ePatchKontakt } from '@/lib/admin/henvendelser/e2e-store';
import { isHenvendelseWorkflowFilter } from '@/lib/admin/henvendelser/workflow-status';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  if (!isHenvendelserE2eMode()) {
    return NextResponse.json({ error: 'Ikke tilgjengelig' }, { status: 404 });
  }
  const url = new URL(request.url);
  const workflowRaw = url.searchParams.get('workflow') ?? 'all';
  const workflow = isHenvendelseWorkflowFilter(workflowRaw) ? workflowRaw : 'all';
  const page = Math.max(1, Number(url.searchParams.get('page') ?? '1') || 1);
  const pageSize = Math.max(1, Number(url.searchParams.get('pageSize') ?? '20') || 20);
  const payload = e2eListKontakt({ workflow, page, pageSize });
  return NextResponse.json({ ...payload, page, pageSize });
}

const patchSchema = z
  .object({
    id: z.string(),
    status: z.enum(CONTACT_MESSAGE_STATUSES).optional(),
    admin_notes: z.string().max(4000).nullable().optional(),
  })
  .strict();

export async function PATCH(request: Request) {
  if (!isHenvendelserE2eMode()) {
    return NextResponse.json({ error: 'Ikke tilgjengelig' }, { status: 404 });
  }
  const body = patchSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ error: 'Ugyldig forespørsel' }, { status: 400 });
  }
  const updated = e2ePatchKontakt(body.data.id, {
    status: body.data.status,
    admin_notes: body.data.admin_notes,
  });
  if (!updated) {
    return NextResponse.json({ error: 'Ikke funnet' }, { status: 404 });
  }
  return NextResponse.json({ ok: true, item: updated });
}