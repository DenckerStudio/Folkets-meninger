import { NextResponse } from 'next/server';
import { assertFormbricksE2eApiEnabled } from '@/lib/admin/formbricks/e2e-api-guard';
import { parseFormbricksResultsPeriodDays } from '@/lib/admin/formbricks/period';
import { loadFormbricksSurveyResults } from '@/lib/admin/formbricks/survey-results';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ surveyId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const guard = assertFormbricksE2eApiEnabled();
  if (!guard.ok) return guard.response;

  const { surveyId } = await context.params;
  const { searchParams } = new URL(request.url);
  const periodDays = parseFormbricksResultsPeriodDays(searchParams.get('period'));

  const result = await loadFormbricksSurveyResults({
    surveyId: surveyId?.trim() ?? '',
    periodDays,
    useMock: true,
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 502 });
  }
  return NextResponse.json(result.results);
}