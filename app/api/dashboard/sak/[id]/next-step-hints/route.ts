import { NextResponse } from 'next/server';
import { checkRateLimit } from '@/lib/rate-limit';
import { trustedClientIp } from '@/lib/trusted-client-ip';
import { getSakPageBundle } from '@/lib/stortinget-page-bundle.server';
import { dedupeSimilarSaker } from '@/lib/sak/similar-issues-dedupe';
import { loadSimilarSakerWithStatus } from '@/lib/sak/similar-issues-load';
import { deriveSakOutcome } from '@/lib/sak/sak-outcome';
import { isResearchTopicDedicatedIssueId } from '@/lib/sak/research-topic-dedicated-issue';
import { fetchPrimaryPartyVotesForSak } from '@/lib/valgomat/party-votes';
import type { SakNextStepHints } from '@/lib/sak/sak-next-step';

export const dynamic = 'force-dynamic';

const RATE_LIMIT = 40;
const RATE_WINDOW_MS = 60_000;

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: RouteParams) {
  const ipRate = await checkRateLimit(
    `sak-next-step:ip:${trustedClientIp(request) || 'unknown'}`,
    RATE_LIMIT,
    RATE_WINDOW_MS,
  );
  if (!ipRate.ok) {
    return NextResponse.json(
      { status: 'error', error: 'For mange forespørsler. Prøv igjen om litt.' },
      { status: 429, headers: { 'Retry-After': String(ipRate.retryAfterSeconds) } },
    );
  }

  const { id } = await params;
  const issueId = id.trim();
  if (!issueId) {
    return NextResponse.json({ status: 'error', error: 'Ugyldig sak' }, { status: 400 });
  }

  const bundle = await getSakPageBundle(issueId);
  if (!bundle) {
    return NextResponse.json({ status: 'error', error: 'Fant ikke sak' }, { status: 404 });
  }

  const isDedicatedResearchSak = isResearchTopicDedicatedIssueId(issueId);
  const outcome = deriveSakOutcome({
    status: bundle.sak.status,
    kortvedtak: bundle.detail.kortvedtak ?? null,
    vedtakstekst: bundle.detail.vedtakstekst ?? null,
  });

  const relaterteIds = (bundle.detail.sak_relasjon_liste ?? []).flatMap(
    (rel: { relatert_sak?: { id?: unknown } }) => {
      const relId = rel.relatert_sak?.id;
      return relId != null ? [String(relId)] : [];
    },
  );

  const [similarLoad, partyVotes] = await Promise.all([
    isDedicatedResearchSak
      ? Promise.resolve({ status: 'ok' as const, items: [] })
      : loadSimilarSakerWithStatus(issueId),
    isDedicatedResearchSak ? Promise.resolve(null) : fetchPrimaryPartyVotesForSak(issueId),
  ]);

  const similarItems =
    similarLoad.status === 'ok'
      ? dedupeSimilarSaker(similarLoad.items, issueId, relaterteIds)
      : [];

  const hasPartyStances =
    partyVotes != null && Object.keys(partyVotes.party_stances).length > 0;

  const hints: SakNextStepHints = {
    isDedicatedResearchSak,
    outcomeKind: outcome.kind,
    hasPartyStances,
    similarPreview: similarItems.slice(0, 3).map((item) => ({
      id: item.id,
      title: item.title,
    })),
  };

  return NextResponse.json(
    { status: 'ok', hints },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}