import { NextResponse } from 'next/server';
import {
  PUBLIC_RESEARCH_TOPICS_IP_LIMIT,
  PUBLIC_RESEARCH_TOPICS_IP_WINDOW_MS,
  publicResearchTopicsRateLimitKey,
} from '@/lib/public-api/rate-limit';
import { checkRateLimit } from '@/lib/rate-limit';
import { listPublicResearchTopics } from '@/lib/research-topics/public-service';
import { trustedClientIp } from '@/lib/trusted-client-ip';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const ipRate = await checkRateLimit(
    publicResearchTopicsRateLimitKey(trustedClientIp(request)),
    PUBLIC_RESEARCH_TOPICS_IP_LIMIT,
    PUBLIC_RESEARCH_TOPICS_IP_WINDOW_MS,
  );
  if (!ipRate.ok) {
    return NextResponse.json(
      { topics: [], error: 'for_mange_foresporsler' },
      {
        status: 429,
        headers: {
          'Retry-After': String(ipRate.retryAfterSeconds),
          'Cache-Control': 'no-store',
        },
      },
    );
  }

  const { searchParams } = new URL(request.url);
  const limit = Math.min(Math.max(Number(searchParams.get('limit') || 6), 1), 12);

  try {
    const topics = await listPublicResearchTopics(limit);
    return NextResponse.json(
      { topics },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=600',
        },
      },
    );
  } catch {
    return NextResponse.json(
      { topics: [], error: 'last_feil' },
      {
        status: 500,
        headers: {
          'Cache-Control': 'no-store',
        },
      },
    );
  }
}
