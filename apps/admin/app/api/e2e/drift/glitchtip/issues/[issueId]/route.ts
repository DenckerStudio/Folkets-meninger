import { NextResponse } from 'next/server';
import { isAdminDriftE2eMode } from '@/lib/admin/drift/e2e-mode';

export const dynamic = 'force-dynamic';

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ issueId: string }> },
) {
  if (!isAdminDriftE2eMode()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  await context.params;
  return NextResponse.json({ ok: true });
}