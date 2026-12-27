import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { isBlogDraftEditConfigured } from '@/lib/admin/blog-draft-edit';
import { fetchEditorialQueueItems } from '@/lib/admin/redaksjonspult/fetch-queue';
import {
  mergeFilterAndSort,
  type EditorialQueueFilters,
} from '@/lib/admin/redaksjonspult/filter-queue';
import {
  EDITORIAL_QUEUE_CONTENT_TYPES,
  type EditorialQueueContentType,
} from '@/lib/admin/redaksjonspult/types';
import { isCmsConfigured } from '@/lib/cms/payload-client';
import { isGodkjenningQueueE2eMode } from '@/lib/admin/godkjenning/e2e-mode';
import { e2eListGodkjenningQueueItems } from '@/lib/admin/godkjenning/e2e-queue-store';

export const dynamic = 'force-dynamic';

function parseTypesParam(value: string | null): EditorialQueueContentType[] | null {
  if (!value?.trim()) return null;
  const parts = value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  const allowed = parts.filter((part): part is EditorialQueueContentType =>
    EDITORIAL_QUEUE_CONTENT_TYPES.includes(part as EditorialQueueContentType),
  );
  return allowed.length ? allowed : null;
}

export async function GET(request: Request) {
  if (isGodkjenningQueueE2eMode()) {
    const url = new URL(request.url);
    const typeParam = url.searchParams.get('type');
    let items = e2eListGodkjenningQueueItems();
    if (typeParam && typeParam !== 'alle') {
      const allowed = new Set(typeParam.split(',').map((part) => part.trim()).filter(Boolean));
      items = items.filter((item) => allowed.has(item.contentType));
    }
    return NextResponse.json({ items, cmsConfigured: true, editEnabled: true });
  }

  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const url = new URL(request.url);
  const filters: EditorialQueueFilters = {
    types: parseTypesParam(url.searchParams.get('type')),
    statuses: url.searchParams.get('status')
      ? url.searchParams
          .get('status')!
          .split(',')
          .map((part) => part.trim())
          .filter(Boolean)
      : null,
    search: url.searchParams.get('q') ?? '',
  };

  const includeExpiredBlog = url.searchParams.get('inkluder_utlopt') !== '0';

  try {
    const items = mergeFilterAndSort(
      await fetchEditorialQueueItems({ includeExpiredBlog, includeAvvistBlog: false }),
      filters,
    );
    return NextResponse.json({
      items,
      cmsConfigured: isCmsConfigured(),
      editEnabled: isBlogDraftEditConfigured(),
    });
  } catch (error) {
    console.error('[redaksjonspult] queue failed', error);
    return NextResponse.json({ error: 'Kunne ikke laste redaksjonskøen.' }, { status: 500 });
  }
}