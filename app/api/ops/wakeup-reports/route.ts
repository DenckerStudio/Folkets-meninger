import { NextResponse } from 'next/server';
import { cronAuthResponse } from '@/lib/cron-auth';
import { verifyOpsSecret } from '@/lib/ops-auth';
import { parseUpsertWakeupReportBody } from '@/lib/research/wakeup-reports/ops-schema';
import { processWakeupReportUpsert } from '@/lib/research/wakeup-reports/service';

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

  const parsed = parseUpsertWakeupReportBody(body);
  if (!parsed.ok) {
    if (parsed.status === 422) {
      return NextResponse.json({ ok: false, rejections: parsed.rejections }, { status: 422 });
    }
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  try {
    const result = await processWakeupReportUpsert(parsed.input, parsed.researchTopicId);
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
    }
    return NextResponse.json({
      ok: true,
      id: result.id,
      request_id: result.request_id,
    });
  } catch (error) {
    console.error('[ops/wakeup-reports]', error);
    return NextResponse.json(
      { ok: false, error: 'Uventet serverfeil ved lagring av rapportutkast' },
      { status: 500 },
    );
  }
}