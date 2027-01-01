import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { loadAdminOversiktPayload } from '@/lib/admin/oversikt/load';

export const dynamic = 'force-dynamic';

export async function GET() {
  const noStore = { 'Cache-Control': 'private, no-store' };
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers: noStore });
  }

  try {
    const payload = await loadAdminOversiktPayload();
    return NextResponse.json(payload, { headers: noStore });
  } catch (error) {
    console.error('[admin/oversikt]', error);
    return NextResponse.json({ error: 'Kunne ikke laste oversikten.' }, { status: 500, headers: noStore });
  }
}