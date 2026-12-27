import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { parseFormbricksResultsPeriodDays } from '@/lib/admin/formbricks/period';
import { loadFormbricksSurveyResults } from '@/lib/admin/formbricks/survey-results';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ surveyId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { surveyId } = await context.params;
  const id = surveyId?.trim() ?? '';
  if (!id) {
    return NextResponse.json({ error: 'Mangler surveyId' }, { status: 400 });
  }

  const { searchParams } = new URL(request.url);
  const periodDays = parseFormbricksResultsPeriodDays(searchParams.get('period'));

  const result = await loadFormbricksSurveyResults({ surveyId: id, periodDays });
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, configured: result.configured },
      { status: result.configured ? 502 : 503 },
    );
  }

  return NextResponse.json(result.results);
}