import { NextResponse } from 'next/server';
import {
  normalizeTverrsokQuery,
  parseTverrsokLimit,
  searchTverrsok,
} from '@/lib/meilisearch/tverrsok';
import { checkRateLimit } from '@/lib/rate-limit';
import {
  parseTverrsokKindFilter,
  tverrsokRateLimitKey,
  TVERRSOK_IP_LIMIT,
  TVERRSOK_IP_WINDOW_MS,
} from '@/lib/search/tverrsok-api';
import { trustedClientIp } from '@/lib/trusted-client-ip';
import {
  pickSearchLogEntityHint,
  sanitizeSearchQueryForLog,
} from '@/lib/search/search-query-sanitize';
import { insertSearchQueryLog } from '@/lib/search/search-query-log.server';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const ipRate = await checkRateLimit(
    tverrsokRateLimitKey(trustedClientIp(request)),
    TVERRSOK_IP_LIMIT,
    TVERRSOK_IP_WINDOW_MS,
  );
  if (!ipRate.ok) {
    return NextResponse.json(
      { error: 'For mange forespørsler. Prøv igjen om litt.' },
      { status: 429, headers: { 'Retry-After': String(ipRate.retryAfterSeconds) } },
    );
  }

  const { searchParams } = new URL(request.url);
  const { query, shouldSearch } = normalizeTverrsokQuery(searchParams.get('q'));
  if (!shouldSearch) {
    return NextResponse.json({ ok: true, mode: 'empty_query', hits: [] });
  }

  const limit = parseTverrsokLimit(searchParams.get('limit'));
  if (limit == null) {
    return NextResponse.json({ error: 'Ugyldig limit' }, { status: 400 });
  }

  const kindFilter = parseTverrsokKindFilter(searchParams.get('kind'));

  const result = await searchTverrsok({ query, limit, kindFilter });
  if (!result.ok) {
    return NextResponse.json({ ok: false, mode: result.mode, error: result.error, hits: [] }, {
      status: 503,
    });
  }

  const sanitized = sanitizeSearchQueryForLog(query);
  if (sanitized.shouldLog && result.hits) {
    const hint = pickSearchLogEntityHint(
      result.hits.map((hit) => ({ kind: hit.kind, id: hit.id })),
    );
    void insertSearchQueryLog({
      query: sanitized.query,
      resultCount: result.hits.length,
      matchedKind: hint.matchedKind,
      matchedEntityHint: hint.matchedEntityHint,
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