import { NextResponse } from 'next/server';
import { cronAuthResponse } from '@/lib/cron-auth';
import { verifyOpsSecret } from '@/lib/ops-auth';
import {
  buildPoliticianHistory,
  normalizePoliticianHistoryTopicFilter,
  parsePoliticianHistoryLimit,
} from '@/lib/ops/politician-history';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  const auth = verifyOpsSecret(request);
  if (!auth.ok) {
    return cronAuthResponse(auth);
  }

  const { id } = await context.params;
  const politicianId = id?.trim();
  if (!politicianId) {
    return NextResponse.json({ error: 'Ugyldig politiker-id' }, { status: 400 });
  }

  const { searchParams } = new URL(request.url);
  const parsedLimit = parsePoliticianHistoryLimit(searchParams.get('limit'));
  if (!parsedLimit.ok) {
    return NextResponse.json({ error: parsedLimit.error }, { status: 400 });
  }

  const topicFilter = normalizePoliticianHistoryTopicFilter(
    searchParams.get('q'),
    searchParams.get('topic'),
  );

  try {
    const history = await buildPoliticianHistory({
      politicianId,
      limit: parsedLimit.limit,
      topicFilter,
    });
    if (!history) {
      return NextResponse.json({ error: 'Fant ikke politiker' }, { status: 404 });
    }
    return NextResponse.json(history);
  } catch (error) {
    console.error('[ops/politikere/history]', error);
    return NextResponse.json({ error: 'Uventet serverfeil' }, { status: 500 });
  }
}