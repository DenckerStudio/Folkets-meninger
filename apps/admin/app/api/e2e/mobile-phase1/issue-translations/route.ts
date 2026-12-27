import { NextResponse } from 'next/server';
import { isAdminMobilePhase1E2eMode } from '@/lib/admin/mobile-phase1/e2e-mode';
import { e2eIssueTranslations } from '@/lib/admin/mobile-phase1/e2e-fixtures';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isAdminMobilePhase1E2eMode()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  return NextResponse.json({ items: e2eIssueTranslations });
}

export async function PATCH(request: Request) {
  if (!isAdminMobilePhase1E2eMode()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  const body = (await request.json().catch(() => ({}))) as {
    issueId?: string;
    lang?: string;
    published?: boolean;
  };
  if (!body.issueId || !body.lang || typeof body.published !== 'boolean') {
    return NextResponse.json({ error: 'Ugyldig forespørsel' }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}