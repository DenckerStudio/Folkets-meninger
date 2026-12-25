import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { loadSystemHealthSnapshot } from '@/lib/admin/system-health/aggregate';
import type { SystemHealthRybbitPeriodHours } from '@/lib/admin/system-health/types';

export const dynamic = 'force-dynamic';

function parseRybbitPeriodHours(raw: string | null): SystemHealthRybbitPeriodHours {
  if (raw === '168' || raw === '7d') return 168;
  return 24;
}

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const url = new URL(request.url);
  const rybbitPeriodHours = parseRybbitPeriodHours(url.searchParams.get('rybbitPeriodHours'));

  try {
    const snapshot = await loadSystemHealthSnapshot({ rybbitPeriodHours });
    return NextResponse.json(snapshot);
  } catch (error) {
    console.error('[admin/system-health]', error);
    return NextResponse.json({ error: 'Kunne ikke laste systemhelse.' }, { status: 500 });
  }
}