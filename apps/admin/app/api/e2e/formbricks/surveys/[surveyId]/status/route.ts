import { NextResponse } from 'next/server';
import { assertFormbricksE2eApiEnabled } from '@/lib/admin/formbricks/e2e-api-guard';
import { updateFormbricksSurveyStatus } from '@/lib/admin/formbricks/survey-mutations';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ surveyId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const guard = assertFormbricksE2eApiEnabled();
  if (!guard.ok) return guard.response;

  const { surveyId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const action =
    body && typeof body === 'object' && typeof (body as { action?: unknown }).action === 'string'
      ? (body as { action: string }).action
      : '';

  if (action !== 'start' && action !== 'pause' && action !== 'complete') {
    return NextResponse.json({ error: 'Ugyldig handling' }, { status: 400 });
  }

  const result = await updateFormbricksSurveyStatus({
    surveyId: surveyId?.trim() ?? '',
    action,
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json(result);
}