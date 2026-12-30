import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin/gate';
import {
  listAdminNotifications,
  markAdminNotificationRead,
} from '@/lib/admin/notifications/repository';

export const dynamic = 'force-dynamic';

const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  unreadOnly: z
    .enum(['0', '1', 'true', 'false'])
    .optional()
    .transform((value) => value === '1' || value === 'true'),
});

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const url = new URL(request.url);
  const query = listQuerySchema.safeParse({
    limit: url.searchParams.get('limit') ?? undefined,
    unreadOnly: url.searchParams.get('unreadOnly') ?? undefined,
  });

  if (!query.success) {
    return NextResponse.json({ error: 'Ugyldige query-parametere' }, { status: 400 });
  }

  try {
    const items = await listAdminNotifications({
      limit: query.data.limit,
      unreadOnly: query.data.unreadOnly,
    });
    return NextResponse.json({ items });
  } catch (err) {
    console.error('[fm-admin] list notifications failed', err);
    return NextResponse.json({ error: 'Kunne ikke hente varsler' }, { status: 500 });
  }
}

const markReadBodySchema = z.object({
  id: z.string().uuid(),
});

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const parsed = markReadBodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Ugyldig innhold' }, { status: 400 });
  }

  try {
    await markAdminNotificationRead(parsed.data.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[fm-admin] mark notification read failed', err);
    return NextResponse.json({ error: 'Kunne ikke markere varsel som lest' }, { status: 500 });
  }
}