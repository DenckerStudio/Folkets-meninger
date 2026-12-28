import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { rescoreEditorialInboxWithLocalAi } from '@/lib/admin/drift/rescore-inbox';

export const dynamic = 'force-dynamic';

export async function POST() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const result = await rescoreEditorialInboxWithLocalAi();
  if (!result.ok) {
    return NextResponse.json({ error: result.message }, { status: result.status });
  }

  return NextResponse.json({
    ok: true,
    scoredCount: result.scoredCount,
    usedLocalAiCount: result.usedLocalAiCount,
    persistedCount: result.persistedCount,
    failedCount: result.failedCount,
  });
}