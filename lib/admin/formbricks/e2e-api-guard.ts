import { NextResponse } from 'next/server';
import { isFormbricksE2eMode } from '@/lib/admin/formbricks/e2e-mode';

export function assertFormbricksE2eApiEnabled():
  | { ok: true }
  | { ok: false; response: NextResponse } {
  if (isFormbricksE2eMode()) {
    return { ok: true };
  }
  return {
    ok: false,
    response: NextResponse.json({ error: 'Not found' }, { status: 404 }),
  };
}