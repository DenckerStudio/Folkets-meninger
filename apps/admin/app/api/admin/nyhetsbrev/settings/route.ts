import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { handleNyhetsbrevSettingsPatch } from '@/lib/admin/nyhetsbrev/api';
import { loadNewsletterSendSettings } from '@/lib/admin/nyhetsbrev/settings';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const settings = await loadNewsletterSendSettings();
  return NextResponse.json({ settings });
}

export async function PATCH(request: Request) {
  const result = await handleNyhetsbrevSettingsPatch(request, requireAdmin);
  return NextResponse.json(result.body, { status: result.status });
}