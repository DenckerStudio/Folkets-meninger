import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { countUnreadAdminNotifications } from '@/lib/admin/notifications/repository';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const count = await countUnreadAdminNotifications();
    return NextResponse.json({ count });
  } catch (err) {
    console.error('[fm-admin] unread notification count failed', err);
    return NextResponse.json({ error: 'Kunne ikke hente antall uleste' }, { status: 500 });
  }
}