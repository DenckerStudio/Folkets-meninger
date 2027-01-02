import { NextResponse } from 'next/server';
import { assertGodkjenningQueueE2eApiEnabled } from '@/lib/admin/godkjenning/e2e-api-guard';
import { godkjenningHref } from '@/lib/admin/hub-routes';
import { e2eListGodkjenningArchived } from '@/lib/admin/godkjenning/e2e-archive-store';
import { e2eListGodkjenningQueueItems } from '@/lib/admin/godkjenning/e2e-queue-store';
import type { EditorialQueueItem } from '@/lib/admin/redaksjonspult/types';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const guard = assertGodkjenningQueueE2eApiEnabled();
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const typeParam = url.searchParams.get('type');
  const blogOnly=typeParam==='blogginnlegg'||typeParam==='om-folkets-meninger';
  const view = url.searchParams.get('view') === 'archive' ? 'archive' : 'pending';

  if (view === 'archive') {
    const archivedItems: EditorialQueueItem[] = e2eListGodkjenningArchived().map((row) => {
      const colon = row.itemKey.indexOf(':');
      const contentType = row.itemKey.slice(0, colon) as EditorialQueueItem['contentType'];
      const contentId = row.itemKey.slice(colon + 1);
      return {
        key: row.itemKey,
        contentType,
        contentId,
        title: row.title,
        ingress: row.reason,
        status: 'avvist',
        statusLabel: 'Arkivert',
        updatedAt: row.archivedAt,
        calendarAt: row.archivedAt,
        sourceCount: 0,
        factReceiptReadiness: 'mangler',
        priority: 0,
        reviewHref: godkjenningHref('alle', { item: row.itemKey }),
        hint: row.reason,
        canRestoreFromQueueArchive: true,
      };
    });
    return NextResponse.json({
      items: archivedItems,
      weakItems: [],
      autoArchivedCount: 0,
      view,
      cmsConfigured: true,
      editEnabled: true,
      ...(blogOnly?{blogReadState:'verified'}:{}),
    });
  }

  let items = e2eListGodkjenningQueueItems();
  if (typeParam && typeParam !== 'alle') {
    const allowed = new Set(typeParam.split(',').map((part) => part.trim()).filter(Boolean));
    items = items.filter((item) => allowed.has(item.contentType));
  }
  return NextResponse.json({
    items,
    weakItems: [],
    autoArchivedCount: 0,
    view,
    cmsConfigured: true,
    editEnabled: true,
    ...(blogOnly?{blogReadState:'verified'}:{}),
  });
}