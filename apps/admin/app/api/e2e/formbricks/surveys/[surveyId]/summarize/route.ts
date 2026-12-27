import { NextResponse } from 'next/server';
import { assertFormbricksE2eApiEnabled } from '@/lib/admin/formbricks/e2e-api-guard';
import { summarizeFormbricksFreeTextThemes } from '@/lib/admin/formbricks/free-text-themes';
import { parseFormbricksResultsPeriodDays } from '@/lib/admin/formbricks/period';
import { loadFormbricksSurveyResults } from '@/lib/admin/formbricks/survey-results';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ surveyId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const guard = assertFormbricksE2eApiEnabled();
  if (!guard.ok) return guard.response;

  const { surveyId } = await context.params;
  const id = surveyId?.trim() ?? '';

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

  const loaded = await loadFormbricksSurveyResults({
    surveyId: id,
    periodDays,
    useMock: true,
  });
  if (!loaded.ok) {
    return NextResponse.json({ error: loaded.error }, { status: 502 });
  }

  const themes = await summarizeFormbricksFreeTextThemes({
    surveyName: loaded.results.surveyName,
    answers: loaded.results.freeTextAnswers,
  });

  return NextResponse.json({ surveyId: id, periodDays, ...themes });
}