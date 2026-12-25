import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import {
  createEditorialInsightDraft,
  parseEditorialInsightDraftRequest,
} from '@/lib/admin/editorial-insight/draft-api';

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

  const parsed = parseEditorialInsightDraftRequest(body);
  if (!parsed) {
    return NextResponse.json({ error: 'Ugyldig utkast-forespørsel.' }, { status: 400 });
  }

  try {
    const result = await createEditorialInsightDraft(parsed);
    return NextResponse.json(result);
  } catch (error) {
    console.error('[admin/editorial-insight/draft]', error);
    return NextResponse.json({ error: 'Kunne ikke opprette utkast.' }, { status: 500 });
  }
}