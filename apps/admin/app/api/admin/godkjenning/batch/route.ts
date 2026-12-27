import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin/gate';
import { runGodkjenningBatchApprove } from '@/lib/admin/godkjenning/batch-actions';
import { isGodkjenningQueueE2eMode } from '@/lib/admin/godkjenning/e2e-mode';
import { e2eRunGodkjenningBatchApprove } from '@/lib/admin/godkjenning/e2e-queue-store';

export const dynamic = 'force-dynamic';

const bodySchema = z
  .object({
    action: z.literal('approve_vurdering'),
    keys: z.array(z.string().trim().min(1).max(400)).min(1).max(40),
  })
  .strict();

export async function POST(request: Request) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Ugyldig forespørsel' }, { status: 400 });
  }

  if (isGodkjenningQueueE2eMode()) {
    const result = e2eRunGodkjenningBatchApprove(parsed.data.keys);
    return NextResponse.json({
      ok: true,
      okCount: result.okCount,
      skippedCount: result.skippedCount,
      failed: [],
    });
  }

  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const result = await runGodkjenningBatchApprove(auth.userId, parsed.data.keys);
  return NextResponse.json({
    ok: result.failed.length === 0,
    okCount: result.okCount,
    skippedCount: result.skippedCount,
    failed: result.failed,
  });
}