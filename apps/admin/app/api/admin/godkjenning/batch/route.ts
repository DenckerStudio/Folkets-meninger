import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin/gate';
import { runGodkjenningBatchApprove } from '@/lib/admin/godkjenning/batch-actions';
export const dynamic = 'force-dynamic';

const bodySchema = z
  .object({
    action: z.literal('approve_vurdering'),
    keys: z.array(z.string().trim().min(1).max(400)).min(1).max(40),
  })
  .strict();

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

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

  const result = await runGodkjenningBatchApprove(auth.userId, parsed.data.keys);
  return NextResponse.json({
    ok: result.failed.length === 0,
    okCount: result.okCount,
    skippedCount: result.skippedCount,
    failed: result.failed,
  });
}