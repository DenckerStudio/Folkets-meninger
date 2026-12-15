import { NextResponse } from 'next/server';
import { cronAuthResponse } from '@/lib/cron-auth';
import { verifyOpsSecret } from '@/lib/ops-auth';
import { parseUpsertDebateSummaryBody } from '@/lib/research/debate-summaries/ops-schema';
import { processDebateSummaryUpsert } from '@/lib/research/debate-summaries/service';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export async function POST(request: Request) {
  const auth = verifyOpsSecret(request);
  if (!auth.ok) {
    return cronAuthResponse(auth);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const parsed = parseUpsertDebateSummaryBody(body);
  if (!parsed.ok) {
    if (parsed.status === 422) {
      return NextResponse.json({ ok: false, rejections: parsed.rejections }, { status: 422 });
    }
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  try {
    const result = await processDebateSummaryUpsert(parsed.input);
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
    }
    return NextResponse.json({
      ok: true,
      package_id: result.package_id,
      draft_ids: result.draft_ids,
      ...(result.cms_post_id ? { cms_post_id: result.cms_post_id, cms_slug: result.cms_slug } : {}),
    });
  } catch (error) {
    console.error('[ops/research/debate-summaries]', error);
    return NextResponse.json(
      { ok: false, error: 'Uventet serverfeil ved lagring av debattoppsummering' },
      { status: 500 },
    );
  }
}