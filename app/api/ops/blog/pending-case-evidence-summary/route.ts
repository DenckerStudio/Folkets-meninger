import { NextResponse } from 'next/server';
import { verifyOpsSecret } from '@/lib/ops-auth';
import { parsePendingCaseEvidenceRequest } from '@/lib/blog/pending-case-qualification';
import { loadPendingCaseEvidence } from '@/lib/blog/load-pending-case-evidence';
import { toPendingCaseEvidenceSummary } from '@/lib/blog/pending-case-evidence-summary';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store' };

/** Read-only compact evidence metadata; never return a source excerpt, title or CMS row. */
export async function POST(request: Request) {
  const auth = verifyOpsSecret(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status, headers });
  const id = parsePendingCaseEvidenceRequest(await request.json().catch(() => null));
  if (!id) return NextResponse.json({ error: 'Ugyldig saks-ID.' }, { status: 400, headers });
  try {
    const result = toPendingCaseEvidenceSummary(await loadPendingCaseEvidence(id));
    return NextResponse.json(result, { status: result.ok ? 200 : result.status, headers });
  } catch {
    return NextResponse.json({ error: 'Kunne ikke verifisere saksgrunnlaget.', autoGenerate: false },
      { status: 502, headers });
  }
}
