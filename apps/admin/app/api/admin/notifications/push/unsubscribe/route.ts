import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { deletePushSubscriptionForUser } from '@/lib/admin/notifications/repository';
import { pushUnsubscribeBodySchema } from '@/lib/admin/notifications/types';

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

  const parsed = pushUnsubscribeBodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Ugyldig innhold', details: parsed.error.flatten() }, { status: 400 });
  }

  try {
    await deletePushSubscriptionForUser(auth.userId, parsed.data.endpoint);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[fm-admin] push unsubscribe failed', err);
    return NextResponse.json({ error: 'Kunne ikke fjerne push-abonnement' }, { status: 500 });
  }
}