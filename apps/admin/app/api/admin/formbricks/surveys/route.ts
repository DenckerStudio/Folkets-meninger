import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { loadFormbricksAdminSurveys } from '@/lib/admin/formbricks/formbricks-admin-client';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const result = await loadFormbricksAdminSurveys();
  if (!result.ok) {
    return NextResponse.json(
      {
        configured: true,
        appUrl: result.appUrl,
        error: result.error,
        surveys: [],
      },
      { status: 502 },
    );
  }

  return NextResponse.json(result);
}