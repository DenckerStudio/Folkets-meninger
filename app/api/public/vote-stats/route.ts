import { NextResponse } from 'next/server';
import {
  buildGovernmentStatsSnapshot,
  GOVERNMENT_STATS_MIN_VOTES,
} from '@/lib/government-stats/snapshot';
import {
  PUBLIC_VOTE_STATS_IP_LIMIT,
  PUBLIC_VOTE_STATS_IP_WINDOW_MS,
  publicVoteStatsRateLimitKey,
} from '@/lib/public-api/rate-limit';
import { checkRateLimit } from '@/lib/rate-limit';
import { trustedClientIp } from '@/lib/trusted-client-ip';
import {
  VOTE_STATS_LICENSE_JSON,
  voteStatsOpenApiResponseHeaders,
} from '@/lib/trust/vote-stats-open-api';

export const dynamic = 'force-dynamic';
export const revalidate = 3600;

function jsonWithLicense(body: Record<string, unknown>) {
  return NextResponse.json(
    { ...body, license: VOTE_STATS_LICENSE_JSON },
    { headers: voteStatsOpenApiResponseHeaders() },
  );
}

export async function GET(request: Request) {
  const ipRate = await checkRateLimit(
    publicVoteStatsRateLimitKey(trustedClientIp(request)),
    PUBLIC_VOTE_STATS_IP_LIMIT,
    PUBLIC_VOTE_STATS_IP_WINDOW_MS,
  );
  if (!ipRate.ok) {
    return NextResponse.json(
      { error: 'For mange forespørsler. Prøv igjen om litt.' },
      {
        status: 429,
        headers: {
          'Retry-After': String(ipRate.retryAfterSeconds),
          ...voteStatsOpenApiResponseHeaders(),
        },
      },
    );
  }

  const { searchParams } = new URL(request.url);
  const issueId = searchParams.get('issue_id');
  const limit = Math.min(200, Math.max(1, parseInt(searchParams.get('limit') ?? '50', 10) || 50));

  const snapshot = await buildGovernmentStatsSnapshot({
    limit: issueId ? undefined : limit,
    issueIds: issueId ? [issueId] : undefined,
  });

  if (issueId) {
    const row = snapshot.issues.find((i) => i.stortingetIssueId === issueId);
    if (!row) {
      return jsonWithLicense({
        stortinget_issue_id: issueId,
        sufficient_data: false,
        min_votes_threshold: GOVERNMENT_STATS_MIN_VOTES,
        message: 'Utilstrekkelig datagrunnlag',
        disclaimer: snapshot.disclaimer,
        generated_at: snapshot.generatedAt,
      });
    }
    return jsonWithLicense({
      ...row,
      disclaimer: snapshot.disclaimer,
      generated_at: snapshot.generatedAt,
    });
  }

  return jsonWithLicense({ ...snapshot });
}
