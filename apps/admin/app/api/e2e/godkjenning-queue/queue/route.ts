import { NextResponse } from 'next/server';
import { assertGodkjenningQueueE2eApiEnabled } from '@/lib/admin/godkjenning/e2e-api-guard';
import { e2eListGodkjenningQueueItems } from '@/lib/admin/godkjenning/e2e-queue-store';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const guard = assertGodkjenningQueueE2eApiEnabled();
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const typeParam = url.searchParams.get('type');
  let items = e2eListGodkjenningQueueItems();
  if (typeParam && typeParam !== 'alle') {
    const allowed = new Set(typeParam.split(',').map((part) => part.trim()).filter(Boolean));
    items = items.filter((item) => allowed.has(item.contentType));
  }
  return NextResponse.json({ items, cmsConfigured: true, editEnabled: true });
}