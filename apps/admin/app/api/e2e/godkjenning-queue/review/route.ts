import { NextResponse } from 'next/server';
import { z } from 'zod';
import { assertGodkjenningQueueE2eApiEnabled } from '@/lib/admin/godkjenning/e2e-api-guard';
import {
  e2eLoadGodkjenningReviewDetail,
  e2ePatchGodkjenningReviewState,
} from '@/lib/admin/godkjenning/e2e-queue-store';

export const dynamic = 'force-dynamic';

const querySchema = z.object({
  item: z.string().trim().min(1).max(400),
});

const patchSchema = z
  .object({
    item: z.string().trim().min(1).max(400),
    action: z.enum(['set_review_state']),
    reviewState: z.enum(['til_vurdering', 'ny', 'avvist']),
  })
  .strict();

export async function GET(request: Request) {
  const guard = assertGodkjenningQueueE2eApiEnabled();
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const parsed = querySchema.safeParse({ item: url.searchParams.get('item') });
  if (!parsed.success) {
    return NextResponse.json({ error: 'Mangler eller ugyldig utkast.' }, { status: 400 });
  }

  const detail = e2eLoadGodkjenningReviewDetail(parsed.data.item);
  if (!detail) {
    return NextResponse.json({ error: 'Fant ikke utkastet.' }, { status: 404 });
  }
  return NextResponse.json({ detail, editEnabled: true });
}

export async function PATCH(request: Request) {
  const guard = assertGodkjenningQueueE2eApiEnabled();
  if (!guard.ok) return guard.response;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Ugyldig forespørsel' }, { status: 400 });
  }

  const result = e2ePatchGodkjenningReviewState(parsed.data.item, parsed.data.reviewState);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ ok: true });
}