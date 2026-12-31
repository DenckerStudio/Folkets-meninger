import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin/gate';
import {
  archiveGodkjenningQueueItem,
  restoreGodkjenningQueueArchive,
} from '@/lib/admin/godkjenning/archive-service';
import { manualArchiveWeakGodkjenningItems } from '@/lib/admin/godkjenning/queue-load';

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

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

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
    const result = await archiveGodkjenningQueueItem({
      itemKey: body.itemKey,
      reason: body.reason?.trim() || 'arkivert manuelt',
      autoArchived: false,
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true, id: result.id });
  }

  if (body.action === 'restore') {
    const result = await restoreGodkjenningQueueArchive(body.itemKey);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  }

  const bulk = await manualArchiveWeakGodkjenningItems(body.itemKeys);
  return NextResponse.json({ ok: true, archivedCount: bulk.archivedCount });
}