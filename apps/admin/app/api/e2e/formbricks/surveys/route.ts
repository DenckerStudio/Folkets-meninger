import { NextResponse } from 'next/server';
import { loadFormbricksAdminCapabilities } from '@/lib/admin/formbricks/capabilities';
import { assertFormbricksE2eApiEnabled } from '@/lib/admin/formbricks/e2e-api-guard';
import { loadFormbricksAdminSurveys } from '@/lib/admin/formbricks/formbricks-admin-client';
import { createFormbricksSurveyDraft } from '@/lib/admin/formbricks/survey-mutations';

export const dynamic = 'force-dynamic';

export async function GET() {
  const guard = assertFormbricksE2eApiEnabled();
  if (!guard.ok) return guard.response;

  const result = await loadFormbricksAdminSurveys({ useMock: true });
  const capabilities = loadFormbricksAdminCapabilities();
  return NextResponse.json({ ...result, capabilities });
}

export async function POST(request: Request) {
  const guard = assertFormbricksE2eApiEnabled();
  if (!guard.ok) return guard.response;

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

  const result = await createFormbricksSurveyDraft({ name, openTextHeadline, type: 'app' });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json(result);
}