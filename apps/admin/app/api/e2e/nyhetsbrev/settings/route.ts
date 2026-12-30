import { NextResponse } from 'next/server';
import { notFound } from 'next/navigation';
import { isAdminNyhetsbrevE2eMode } from '@/lib/admin/nyhetsbrev/e2e-mode';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isAdminNyhetsbrevE2eMode()) {
    notFound();
  }
  return NextResponse.json({ settings: { sendHour: 15, sendMinute: 0 } });
}

export async function PATCH() {
  if (!isAdminNyhetsbrevE2eMode()) {
    notFound();
  }
  return NextResponse.json({ ok: true, settings: { sendHour: 15, sendMinute: 30 } });
}