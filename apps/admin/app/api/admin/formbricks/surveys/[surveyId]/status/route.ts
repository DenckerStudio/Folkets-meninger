import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { updateFormbricksSurveyStatus } from '@/lib/admin/formbricks/survey-mutations';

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

  const confirmed =
    body &&
    typeof body === 'object' &&
    (body as { confirmed?: unknown }).confirmed === true;
  if (!confirmed) {
    return NextResponse.json(
      { error: 'Bekreft handlingen før den utføres.' },
      { status: 400 },
    );
  }

  const result = await updateFormbricksSurveyStatus({
    surveyId: id,
    action,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, unsupported: result.unsupported === true },
      { status: result.status },
    );
  }

  return NextResponse.json(result);
}