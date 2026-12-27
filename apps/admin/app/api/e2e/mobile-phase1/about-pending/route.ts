import { NextResponse } from 'next/server';
import { isAdminMobilePhase1E2eMode } from '@/lib/admin/mobile-phase1/e2e-mode';
import { e2eAboutPendingDrafts } from '@/lib/admin/mobile-phase1/e2e-fixtures';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isAdminMobilePhase1E2eMode()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  return NextResponse.json({
    cms_configured: true,
    drafts: e2eAboutPendingDrafts,
  });
}

export async function PATCH(request: Request) {
  if (!isAdminMobilePhase1E2eMode()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  const body = (await request.json().catch(() => ({}))) as { id?: string; action?: string };
  if (!body.id || (body.action !== 'publish' && body.action !== 'discard')) {
    return NextResponse.json({ message: 'Ugyldig forespørsel' }, { status: 400 });
  }
  return NextResponse.json({ ok: true, message: 'E2E ok' });
}