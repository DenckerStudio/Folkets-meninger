import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { upsertPushSubscription } from '@/lib/admin/notifications/repository';
import { pushSubscribeBodySchema } from '@/lib/admin/notifications/types';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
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

  const parsed = pushSubscribeBodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Ugyldig innhold', details: parsed.error.flatten() }, { status: 400 });
  }

  try {
    await upsertPushSubscription({
      userId: auth.userId,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.keys.p256dh,
      authKey: parsed.data.keys.auth,
      userAgent: parsed.data.userAgent,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[fm-admin] push subscribe failed', err);
    return NextResponse.json({ error: 'Kunne ikke registrere push-abonnement' }, { status: 500 });
  }
}