import { NextResponse } from 'next/server';
import { z } from 'zod';
import { assertGodkjenningQueueE2eApiEnabled } from '@/lib/admin/godkjenning/e2e-api-guard';
import { e2eRunGodkjenningBatchApprove } from '@/lib/admin/godkjenning/e2e-queue-store';

export const dynamic = 'force-dynamic';

const bodySchema = z
  .object({
    action: z.literal('approve_vurdering'),
    keys: z.array(z.string().trim().min(1).max(400)).min(1).max(40),
  })
  .strict();

export async function POST(request: Request) {
  const guard = assertGodkjenningQueueE2eApiEnabled();
  if (!guard.ok) return guard.response;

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

  const result = e2eRunGodkjenningBatchApprove(parsed.data.keys);
  return NextResponse.json({
    ok: true,
    okCount: result.okCount,
    skippedCount: result.skippedCount,
    failed: [],
  });
}