import { NextResponse } from 'next/server';
import { getSakPageBundle } from '@/lib/stortinget-page-bundle.server';
import { loadSakFolkVsStortingetBundle } from '@/lib/sak/load-folk-vs-stortinget.server';
import { isResearchTopicDedicatedIssueId } from '@/lib/sak/research-topic-dedicated-issue';
import { redactPublicFolkChoiceFields } from '@/lib/public-aggregate/folk-public-output';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const bundle = await getSakPageBundle(id).catch(() => null);
  if (!bundle || isResearchTopicDedicatedIssueId(bundle.sak.id)) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const { sak, detail } = bundle;
  const historicFolk = redactPublicFolkChoiceFields({
    for: sak.votes.for,
    against: sak.votes.against,
    abstain: sak.votes.abstain,
    total: sak.votes.total,
  });

  const loaded = await loadSakFolkVsStortingetBundle({
    sakId: sak.id,
    historicFolk,
    sakVedtak: {
      kortvedtak: detail.kortvedtak ?? null,
      vedtakstekst: detail.vedtakstekst ?? null,
    },
  });

  return NextResponse.json({
    model: loaded.model,
    stanceFolk: loaded.stanceFolk,
  });
}