import { NextResponse } from 'next/server';
import {
  normalizeTverrsokQuery,
  parseTverrsokLimit,
  searchTverrsok,
} from '@/lib/meilisearch/tverrsok';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const { query, shouldSearch } = normalizeTverrsokQuery(searchParams.get('q'));
  if (!shouldSearch) {
    return NextResponse.json({ ok: true, mode: 'empty_query', hits: [] });
  }

  const limit = parseTverrsokLimit(searchParams.get('limit'));
  if (limit == null) {
    return NextResponse.json({ error: 'Ugyldig limit' }, { status: 400 });
  }

  const result = await searchTverrsok({ query, limit });
  if (!result.ok) {
    return NextResponse.json({ ok: false, mode: result.mode, error: result.error, hits: [] }, {
      status: 503,
    });
  }

  const body =
    result.mode === 'meilisearch'
      ? {
          ok: true as const,
          mode: result.mode,
          hits: result.hits,
          processingTimeMs: result.processingTimeMs,
        }
      : { ok: true as const, mode: result.mode, hits: result.hits };

  return NextResponse.json(body);
}