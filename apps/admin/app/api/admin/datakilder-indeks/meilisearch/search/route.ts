import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { meilisearchSearch } from '@/lib/meilisearch/client';
import { meilisearchIndexUid } from '@/lib/meilisearch/config';
import { TVERRSOK_N8N_INDEX_UIDS } from '@/lib/meilisearch/index-uids';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const q = typeof record.q === 'string' ? record.q.trim() : '';
  if (!q) {
    return NextResponse.json({ error: 'Mangler søkestreng' }, { status: 400 });
  }

  const requestedIndex =
    typeof record.indexUid === 'string' ? record.indexUid.trim() : meilisearchIndexUid();
  const allowed = new Set<string>([meilisearchIndexUid(), ...TVERRSOK_N8N_INDEX_UIDS]);
  const indexUid = allowed.has(requestedIndex) ? requestedIndex : meilisearchIndexUid();

  const limitRaw = record.limit;
  const limit =
    typeof limitRaw === 'number' && Number.isFinite(limitRaw)
      ? Math.min(20, Math.max(1, Math.floor(limitRaw)))
      : 8;

  const search = await meilisearchSearch(indexUid, { q, limit });
  if (!search.ok) {
    return NextResponse.json({ error: search.error }, { status: search.status });
  }

  return NextResponse.json({
    ok: true,
    indexUid,
    processingTimeMs: search.data.processingTimeMs ?? null,
    hits: (search.data.hits ?? []).map((hit) => ({
      id: hit.id ?? null,
      title: hit.title ?? hit._formatted?.title ?? 'Uten tittel',
      excerpt:
        hit._formatted?.excerpt ??
        hit._formatted?.summary ??
        hit.excerpt ??
        hit.summary ??
        '',
    })),
  });
}