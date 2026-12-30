import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import {
  getAdminNotificationPreferences,
  setAdminNotificationPreferences,
} from '@/lib/admin/notifications/repository';
import { adminNotificationPreferencesPatchSchema } from '@/lib/admin/notifications/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const preferences = await getAdminNotificationPreferences(auth.userId);
    return NextResponse.json({ preferences });
  } catch (err) {
    console.error('[fm-admin] get notification preferences failed', err);
    return NextResponse.json({ error: 'Kunne ikke hente preferanser' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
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

  const parsed = adminNotificationPreferencesPatchSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Ugyldig innhold', details: parsed.error.flatten() }, { status: 400 });
  }

  try {
    await setAdminNotificationPreferences(auth.userId, parsed.data.preferences);
    const preferences = await getAdminNotificationPreferences(auth.userId);
    return NextResponse.json({ preferences });
  } catch (err) {
    console.error('[fm-admin] set notification preferences failed', err);
    return NextResponse.json({ error: 'Kunne ikke lagre preferanser' }, { status: 500 });
  }
}