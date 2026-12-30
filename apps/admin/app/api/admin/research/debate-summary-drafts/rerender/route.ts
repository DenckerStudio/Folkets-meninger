import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { rerenderUnpublishedDebateSummaryDrafts } from '@/lib/research/debate-summaries/rerender-unpublished-drafts';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown = {};
  try {
    const text = await request.text();
    if (text.trim()) {
      body = JSON.parse(text);
    }
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const dryRun = record.dry_run !== false;
  const packageId = typeof record.package_id === 'string' ? record.package_id : null;

  const result = await rerenderUnpublishedDebateSummaryDrafts({
    dryRun,
    packageId,
  });

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 500 });
  }

  return NextResponse.json(result);
}