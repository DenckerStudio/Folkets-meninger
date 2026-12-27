import { NextResponse } from 'next/server';
import { z } from 'zod';
import { assertGodkjenningQueueE2eApiEnabled } from '@/lib/admin/godkjenning/e2e-api-guard';
import { e2eApplyContentFeedback } from '@/lib/admin/godkjenning/e2e-queue-store';

export const dynamic = 'force-dynamic';

const querySchema = z.object({
  content_type: z.string().min(1),
  content_id: z.string().min(1),
});

const bodySchema = z
  .object({
    content_type: z.string().min(1),
    content_id: z.string().min(1),
    verdict: z.enum(['approve', 'reject', 'neutral']),
  })
  .strict();

export async function GET(request: Request) {
  const guard = assertGodkjenningQueueE2eApiEnabled();
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const parsed = querySchema.safeParse({
    content_type: url.searchParams.get('content_type'),
    content_id: url.searchParams.get('content_id'),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: 'Ugyldig forespørsel' }, { status: 400 });
  }

  return NextResponse.json({ feedback: null });
}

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

  const result = e2eApplyContentFeedback({
    contentType: parsed.data.content_type,
    contentId: parsed.data.content_id,
    verdict: parsed.data.verdict,
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ regeneration: true });
}