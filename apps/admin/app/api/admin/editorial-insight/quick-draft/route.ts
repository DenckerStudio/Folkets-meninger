import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import {
  createInsightQuickDraft,
  parseInsightQuickDraftBody,
} from '@/lib/admin/editorial-insight/one-click-drafts';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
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

  try {
    const result = await createInsightQuickDraft({
      request: parsed,
      adminUserId: auth.userId,
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json(result);
  } catch (error) {
    console.error('[admin/editorial-insight/quick-draft]', error);
    return NextResponse.json({ error: 'Kunne ikke opprette utkast.' }, { status: 500 });
  }
}