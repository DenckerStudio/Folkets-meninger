import { NextResponse } from 'next/server';
import { notFound } from 'next/navigation';
import { isAdminNyhetsbrevE2eMode } from '@/lib/admin/nyhetsbrev/e2e-mode';

export const dynamic = 'force-dynamic';

export async function POST() {
  if (!isAdminNyhetsbrevE2eMode()) {
    notFound();
  }
  return NextResponse.json({ ok: true });
}