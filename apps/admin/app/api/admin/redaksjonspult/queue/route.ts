import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { isBlogDraftEditConfigured } from '@/lib/admin/blog-draft-edit';
import { loadGodkjenningQueueResponse, type GodkjenningQueueView } from '@/lib/admin/godkjenning/queue-load';
import type { EditorialQueueFilters } from '@/lib/admin/redaksjonspult/filter-queue';
import {
  EDITORIAL_QUEUE_CONTENT_TYPES,
  type EditorialQueueContentType,
} from '@/lib/admin/redaksjonspult/types';
import { isCmsConfigured } from '@/lib/cms/payload-client';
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

  const includeExpiredBlog = url.searchParams.get('inkluder_utlopt') === '1';
  const viewParam = url.searchParams.get('view');
  const view: GodkjenningQueueView = viewParam === 'archive' ? 'archive' : 'pending';

  try {
    const loaded = await loadGodkjenningQueueResponse({
      filters,
      view,
      includeExpiredBlog,
    });
    return NextResponse.json({
      items: loaded.items,
      weakItems: loaded.weakItems,
      autoArchivedCount: loaded.autoArchivedCount,
      autoArchivedKeys: loaded.autoArchivedKeys,
      view,
      ...(loaded.blogReadState?{blogReadState:loaded.blogReadState}:{}),
      cmsConfigured: isCmsConfigured(),
      editEnabled: isBlogDraftEditConfigured(),
    });
  } catch (error) {
    console.error('[redaksjonspult] queue failed', error);
    return NextResponse.json({ error: 'Kunne ikke laste redaksjonskøen.' }, { status: 500 });
  }
}