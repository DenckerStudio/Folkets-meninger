import { NextResponse } from 'next/server';
import { assertFormbricksE2eApiEnabled } from '@/lib/admin/formbricks/e2e-api-guard';
import { fetchEditorialQueueItems } from '@/lib/admin/redaksjonspult/fetch-queue';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const guard = assertFormbricksE2eApiEnabled();
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const type = url.searchParams.get('type');

  const items = await fetchEditorialQueueItems({
    includeExpiredBlog: false,
    includeAvvistBlog: false,
  });

  const filtered =
    type && type !== 'alle'
      ? items.filter((item) => item.contentType === type)
      : items;

  return NextResponse.json({ items: filtered });
}