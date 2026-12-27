import { NextResponse } from 'next/server';
import { isGodkjenningQueueE2eMode } from '@/lib/admin/godkjenning/e2e-mode';

export function assertGodkjenningQueueE2eApiEnabled():
  | { ok: true }
  | { ok: false; response: NextResponse } {
  if (isGodkjenningQueueE2eMode()) {
    return { ok: true };
  }
  return {
    ok: false,
    response: NextResponse.json({ error: 'Not found' }, { status: 404 }),
  };
}