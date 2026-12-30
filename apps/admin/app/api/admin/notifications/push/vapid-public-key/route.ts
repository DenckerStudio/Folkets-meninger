import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { getWebPushVapidPublicKey } from '@/lib/admin/notifications/vapid';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const publicKey = getWebPushVapidPublicKey();
  if (!publicKey) {
    return NextResponse.json({ error: 'Web push er ikke konfigurert' }, { status: 503 });
  }

  return NextResponse.json({ publicKey });
}