import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { insertFormbricksPollSuggestion } from '@/lib/admin/formbricks/poll-suggestions.server';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Ugyldig forespørsel' }, { status: 400 });
  }

  const record = body as Record<string, unknown>;
  const surveyId = typeof record.surveyId === 'string' ? record.surveyId : '';
  const surveyName = typeof record.surveyName === 'string' ? record.surveyName : '';
  const suggestedQuestion =
    typeof record.suggestedQuestion === 'string' ? record.suggestedQuestion : '';
  const responseSampleCount =
    typeof record.responseSampleCount === 'number' ? record.responseSampleCount : 0;
  const theme = record.theme;

  if (!surveyId || !theme || typeof theme !== 'object') {
    return NextResponse.json({ error: 'Mangler survey eller tema' }, { status: 400 });
  }

  const t = theme as Record<string, unknown>;
  const title = typeof t.title === 'string' ? t.title : '';
  const summary = typeof t.summary === 'string' ? t.summary : '';
  const exampleQuotes = Array.isArray(t.exampleQuotes)
    ? t.exampleQuotes.filter((q): q is string => typeof q === 'string')
    : [];

  const result = await insertFormbricksPollSuggestion({
    surveyId,
    surveyName: surveyName || 'Undersøkelse',
    theme: { title, summary, exampleQuotes },
    suggestedQuestion,
    adminUserId: auth.userId,
    responseSampleCount,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    ok: true,
    id: result.id,
    message:
      'Avstemningsforslaget ligger i utkastkøen under Godkjenning → Avstemninger. Ingen avstemning er opprettet ennå.',
  });
}