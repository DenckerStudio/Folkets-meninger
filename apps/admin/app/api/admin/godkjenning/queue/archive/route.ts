import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin/gate';
import {
  archiveBatch,
  archiveGodkjenningQueueItem,
  restoreGodkjenningQueueArchive,
} from '@/lib/admin/godkjenning/archive-service';

const bodySchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('archive'),
    expectedAt: z.string().datetime({ offset: true }).optional(),
    itemKey: z.string().min(1),
    reason: z.string().max(500).optional(),
  }),
  z.object({
    action: z.literal('restore'),
    expectedAt: z.string().datetime({ offset: true }).optional(),
    itemKey: z.string().min(1),
  }),
  z.object({
    action: z.literal('bulk_weak'),
    versions: z.record(z.string(), z.string().datetime({ offset: true })).optional(),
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
      expectedAt: body.expectedAt,
      reason: body.reason?.trim() || 'arkivert manuelt',
      autoArchived: false,
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ ok: true, id: result.id });
  }

  if (body.action === 'restore') {
    const result = await restoreGodkjenningQueueArchive(body.itemKey, body.expectedAt);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ ok: true });
  }

  const bulk = await archiveBatch(body.itemKeys.map((itemKey) => ({
    itemKey,
    expectedAt: body.versions?.[itemKey],
    reason: 'svakt utkast (bulk)',
  })));
  if (!bulk.ok) {
    const status = bulk.failures.some((failure) => failure.status >= 500) ? 500 : 409;
    return NextResponse.json({
      ...bulk, error: `${bulk.archivedCount} av ${body.itemKeys.length} arkivert. Noen utkast kunne ikke arkiveres.`,
    }, { status });
  }
  return NextResponse.json(bulk);
}
