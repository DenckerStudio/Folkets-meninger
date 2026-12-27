import { NextResponse } from 'next/server';
import { isAdminMobilePhase1E2eMode } from '@/lib/admin/mobile-phase1/e2e-mode';
import { e2eIssueContentDrafts } from '@/lib/admin/mobile-phase1/e2e-fixtures';

const publishedByIssueId = new Map<string, boolean>();

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isAdminMobilePhase1E2eMode()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  const items = e2eIssueContentDrafts.map((row) => ({
    ...row,
    published: publishedByIssueId.get(row.issueId) ?? row.published,
  }));
  return NextResponse.json({ items });
}

export async function PATCH(request: Request) {
  if (!isAdminMobilePhase1E2eMode()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  const body = (await request.json().catch(() => ({}))) as {
    issueId?: string;
    published?: boolean;
  };
  if (!body.issueId || typeof body.published !== 'boolean') {
    return NextResponse.json({ error: 'Ugyldig forespørsel' }, { status: 400 });
  }
  publishedByIssueId.set(body.issueId, body.published);
  return NextResponse.json({ ok: true });
}