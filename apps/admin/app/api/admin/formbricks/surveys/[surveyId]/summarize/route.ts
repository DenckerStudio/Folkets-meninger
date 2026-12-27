import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { summarizeFormbricksFreeTextThemes } from '@/lib/admin/formbricks/free-text-themes';
import { parseFormbricksResultsPeriodDays } from '@/lib/admin/formbricks/period';
import { loadFormbricksSurveyResults } from '@/lib/admin/formbricks/survey-results';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ surveyId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { surveyId } = await context.params;
  const id = surveyId?.trim() ?? '';
  if (!id) {
    return NextResponse.json({ error: 'Mangler surveyId' }, { status: 400 });
  }

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const periodRaw =
    body && typeof body === 'object' && 'periodDays' in body
      ? String((body as { periodDays?: unknown }).periodDays ?? '30')
      : '30';
  const periodDays = parseFormbricksResultsPeriodDays(periodRaw);

  const loaded = await loadFormbricksSurveyResults({ surveyId: id, periodDays });
  if (!loaded.ok) {
    return NextResponse.json({ error: loaded.error }, { status: loaded.configured ? 502 : 503 });
  }

  const themes = await summarizeFormbricksFreeTextThemes({
    surveyName: loaded.results.surveyName,
    answers: loaded.results.freeTextAnswers,
  });

  if (!themes.ok) {
    return NextResponse.json({ error: themes.error }, { status: 500 });
  }

  return NextResponse.json({
    surveyId: id,
    periodDays,
    ...themes,
  });
}