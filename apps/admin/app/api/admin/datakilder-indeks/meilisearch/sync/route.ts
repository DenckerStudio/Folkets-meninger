import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { parseMeilisearchSyncKinds, syncMeilisearchKinds } from '@/lib/meilisearch/sync';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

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
  const parsedKinds = parseMeilisearchSyncKinds(record.kinds);
  if (!parsedKinds.ok) {
    return NextResponse.json({ error: parsedKinds.error }, { status: 400 });
  }

  const result = await syncMeilisearchKinds(parsedKinds.kinds);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    ok: true,
    indexUid: result.indexUid,
    kinds: result.kinds,
    documents: result.documents,
  });
}