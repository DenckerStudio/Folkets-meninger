import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isHenvendelserE2eMode } from '@/lib/admin/henvendelser/e2e-mode';
import {
  e2eGetInnspillById,
  e2eListInnspill,
  e2ePatchInnspill,
} from '@/lib/admin/henvendelser/e2e-store';
import {
  HENVENDELSE_WORKFLOW_FILTERS,
  isHenvendelseWorkflowFilter,
} from '@/lib/admin/henvendelser/workflow-status';
import { SITE_FEEDBACK_STATUSES } from '@/lib/admin/site-feedback/constants';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  if (!isHenvendelserE2eMode()) {
    return NextResponse.json({ error: 'Ikke tilgjengelig' }, { status: 404 });
  }
  const url = new URL(request.url);
  const id = url.searchParams.get('id');
  if (id) {
    const item = e2eGetInnspillById(id);
    if (!item) {
      return NextResponse.json({ error: 'Ikke funnet' }, { status: 404 });
    }
    return NextResponse.json({ item });
  }
  const workflowRaw = url.searchParams.get('workflow') ?? 'all';
  const workflow = isHenvendelseWorkflowFilter(workflowRaw) ? workflowRaw : 'all';
  const page = Math.max(1, Number(url.searchParams.get('page') ?? '1') || 1);
  const pageSize = Math.max(1, Number(url.searchParams.get('pageSize') ?? '20') || 20);
  const payload = e2eListInnspill({ workflow, page, pageSize });
  return NextResponse.json({ ...payload, page, pageSize });
}

const patchSchema = z.object({
  id: z.string(),
  status: z.enum(SITE_FEEDBACK_STATUSES),
});

export async function PATCH(request: Request) {
  if (!isHenvendelserE2eMode()) {
    return NextResponse.json({ error: 'Ikke tilgjengelig' }, { status: 404 });
  }
  const body = patchSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ error: 'Ugyldig forespørsel' }, { status: 400 });
  }
  const updated = e2ePatchInnspill(body.data.id, body.data.status);
  if (!updated) {
    return NextResponse.json({ error: 'Ikke funnet' }, { status: 404 });
  }
  return NextResponse.json({ ok: true, item: updated });
}