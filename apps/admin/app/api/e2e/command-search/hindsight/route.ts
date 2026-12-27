import { NextResponse } from 'next/server';
import { isAdminCommandSearchE2eMode } from '@/lib/admin/command-search/e2e-mode';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isAdminCommandSearchE2eMode()) {
    return NextResponse.json({ error: 'Ikke tilgjengelig' }, { status: 404 });
  }
  return NextResponse.json({
    configured: true,
    adminUrl: 'https://hindsight.heyklever.app',
    bankId: 'folkets-meninger',
    health: { ok: true, status: 'healthy' },
    banks: [{ id: 'folkets-meninger', name: 'E2E' }],
  });
}