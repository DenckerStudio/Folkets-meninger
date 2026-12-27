import { NextResponse } from 'next/server';
import { z } from 'zod';
import { assertFormbricksE2eApiEnabled } from '@/lib/admin/formbricks/e2e-api-guard';
import { loadEditorialReviewDetail } from '@/lib/admin/redaksjonspult/review-detail';

export const dynamic = 'force-dynamic';

const querySchema = z.object({
  item: z.string().trim().min(1).max(400),
});

export async function GET(request: Request) {
  const guard = assertFormbricksE2eApiEnabled();
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const parsed = querySchema.safeParse({ item: url.searchParams.get('item') });
  if (!parsed.success) {
    return NextResponse.json({ error: 'Mangler eller ugyldig utkast.' }, { status: 400 });
  }

  const detail = await loadEditorialReviewDetail(parsed.data.item);
  if (!detail) {
    return NextResponse.json({ error: 'Fant ikke utkastet.' }, { status: 404 });
  }
  return NextResponse.json({ detail });
}