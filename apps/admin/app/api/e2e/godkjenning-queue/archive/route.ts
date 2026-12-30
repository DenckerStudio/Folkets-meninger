import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  e2eArchiveGodkjenningItem,
  e2eRestoreGodkjenningItem,
} from '@/lib/admin/godkjenning/e2e-archive-store';
import { assertGodkjenningQueueE2eApiEnabled } from '@/lib/admin/godkjenning/e2e-api-guard';

const bodySchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('archive'),
    itemKey: z.string().min(1),
    reason: z.string().max(500).optional(),
  }),
  z.object({
    action: z.literal('restore'),
    itemKey: z.string().min(1),
  }),
  z.object({
    action: z.literal('bulk_weak'),
    itemKeys: z.array(z.string().min(1)).min(1).max(50),
  }),
]);

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const guard = assertGodkjenningQueueE2eApiEnabled();
  if (!guard.ok) return guard.response;

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON.' }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Ugyldig forespørsel.' }, { status: 400 });
  }

  const body = parsed.data;
  if (body.action === 'archive') {
    e2eArchiveGodkjenningItem({
      itemKey: body.itemKey,
      reason: body.reason?.trim() || 'arkivert (E2E)',
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'restore') {
    const ok = e2eRestoreGodkjenningItem(body.itemKey);
    if (!ok) return NextResponse.json({ error: 'Fant ingen arkivering.' }, { status: 404 });
    return NextResponse.json({ ok: true });
  }

  for (const itemKey of body.itemKeys) {
    e2eArchiveGodkjenningItem({ itemKey, reason: 'svakt utkast (E2E)' });
  }
  return NextResponse.json({ ok: true, archivedCount: body.itemKeys.length });
}