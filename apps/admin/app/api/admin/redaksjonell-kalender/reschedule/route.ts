import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { rescheduleEditorialCalendarItem } from '@/lib/admin/redaksjonell-kalender/reschedule-item';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON.' }, { status: 400 });
  }

  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Ugyldig forespørsel.' }, { status: 400 });
  }

  const record = body as Record<string, unknown>;
  const itemId = typeof record.itemId === 'string' ? record.itemId : '';
  const dayKey = typeof record.dayKey === 'string' ? record.dayKey : '';
  const previousCalendarAt =
    typeof record.previousCalendarAt === 'string' ? record.previousCalendarAt : null;
  if (!itemId || !dayKey) {
    return NextResponse.json({ error: 'Mangler element eller dato.' }, { status: 400 });
  }

  const result = await rescheduleEditorialCalendarItem({
    itemId,
    dayKey,
    previousCalendarAt,
    adminUserId: auth.userId,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result);
}