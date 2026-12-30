import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { markAllAdminNotificationsRead } from '@/lib/admin/notifications/repository';

export const dynamic = 'force-dynamic';

export async function POST() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const updated = await markAllAdminNotificationsRead();
    return NextResponse.json({ updated });
  } catch (err) {
    console.error('[fm-admin] mark all notifications read failed', err);
    return NextResponse.json({ error: 'Kunne ikke markere alle som lest' }, { status: 500 });
  }
}