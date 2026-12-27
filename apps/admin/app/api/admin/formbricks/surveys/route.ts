import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { loadFormbricksAdminCapabilities } from '@/lib/admin/formbricks/capabilities';
import { loadFormbricksAdminSurveys } from '@/lib/admin/formbricks/formbricks-admin-client';
import { createFormbricksSurveyDraft } from '@/lib/admin/formbricks/survey-mutations';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const [result, capabilities] = await Promise.all([
    loadFormbricksAdminSurveys(),
    Promise.resolve(loadFormbricksAdminCapabilities()),
  ]);

  if (!result.ok) {
    return NextResponse.json(
      {
        configured: true,
        appUrl: result.appUrl,
        error: result.error,
        surveys: [],
        fetchedAt: result.fetchedAt,
        capabilities,
      },
      { status: 502 },
    );
  }

  return NextResponse.json({ ...result, capabilities });
}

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

  const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : null;
  const name = typeof record?.name === 'string' ? record.name : '';
  const openTextHeadline =
    typeof record?.openTextHeadline === 'string' ? record.openTextHeadline : undefined;
  const type = record?.type === 'link' || record?.type === 'app' ? record.type : undefined;

  const result = await createFormbricksSurveyDraft({ name, openTextHeadline, type });
  if (!result.ok) {
    return NextResponse.json(
      {
        error: result.error,
        unsupported: result.unsupported === true,
      },
      { status: result.status },
    );
  }

  return NextResponse.json(result);
}