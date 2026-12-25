import { NextResponse } from 'next/server';
import { loadEditorialCalendar, parseCalendarWindow } from '@/lib/admin/redaksjonell-kalender/aggregate';
import { requireAdmin } from '@/lib/admin/gate';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const url = new URL(request.url);
  const window = parseCalendarWindow(url.searchParams);
  const payload = await loadEditorialCalendar(window);

  return NextResponse.json(payload);
}