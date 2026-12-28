import { NextResponse } from 'next/server';
import { isAdminDriftE2eMode } from '@/lib/admin/drift/e2e-mode';

export const dynamic = 'force-dynamic';

export async function POST() {
  if (!isAdminDriftE2eMode()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  return NextResponse.json({
    ok: true,
    scoredCount: 2,
    usedLocalAiCount: 1,
    persistedCount: 2,
    failedCount: 0,
  });
}