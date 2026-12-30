import { NextResponse } from 'next/server';
import { notFound } from 'next/navigation';
import { isAdminNyhetsbrevE2eMode } from '@/lib/admin/nyhetsbrev/e2e-mode';
import { E2E_NYHETSBREV_DRAFT } from '@/lib/admin/nyhetsbrev/e2e-fixtures';
import { bumpE2eNyhetsbrevUpdatedAt, e2eNyhetsbrevState } from '@/lib/admin/nyhetsbrev/e2e-state';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request) {
  if (!isAdminNyhetsbrevE2eMode()) {
    notFound();
  }
  const body = (await request.json().catch(() => ({}))) as { expected_updated_at?: string };
  if (body.expected_updated_at && body.expected_updated_at !== e2eNyhetsbrevState.updatedAt) {
    return NextResponse.json({ error: 'Utkastet er endret — last inn på nytt før du lagrer.' }, { status: 409 });
  }
  const draft = {
    ...E2E_NYHETSBREV_DRAFT,
    updatedAt: bumpE2eNyhetsbrevUpdatedAt(),
  };
  return NextResponse.json({ ok: true, draft });
}