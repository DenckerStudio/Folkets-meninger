import { NextResponse } from 'next/server';
import { notFound } from 'next/navigation';
import { isAdminNyhetsbrevE2eMode } from '@/lib/admin/nyhetsbrev/e2e-mode';
import { E2E_NYHETSBREV_DRAFT } from '@/lib/admin/nyhetsbrev/e2e-fixtures';

export const dynamic = 'force-dynamic';

export async function PATCH() {
  if (!isAdminNyhetsbrevE2eMode()) {
    notFound();
  }
  return NextResponse.json({ ok: true, draft: E2E_NYHETSBREV_DRAFT });
}