import { NextResponse } from 'next/server';
import {
  createInsightQuickDraft,
  parseInsightQuickDraftBody,
} from '@/lib/admin/editorial-insight/one-click-drafts';
import { requireE2eModernization2cApi } from '@/lib/admin/modernization-2c/e2e-api-guard';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const guard = requireE2eModernization2cApi();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON.' }, { status: 400 });
  }

  const parsed = parseInsightQuickDraftBody(body);
  if (!parsed) {
    return NextResponse.json({ error: 'Ugyldig utkast-forespørsel.' }, { status: 400 });
  }

  const result = await createInsightQuickDraft({
    request: parsed,
    adminUserId: 'e2e-admin',
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json(result);
}