import { NextResponse } from 'next/server';
import { requireE2eModernization4aApi } from '@/lib/admin/modernization-4a/e2e-api-guard';
import {
  E2E_THRESHOLD_CANDIDATE_ID,
  e2eCreateThresholdPollDraft,
} from '@/lib/admin/sak-poll/e2e-fixtures';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const guard = requireE2eModernization4aApi();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const url = new URL(request.url);
  const id = url.searchParams.get('id')?.trim() ?? E2E_THRESHOLD_CANDIDATE_ID;
  if (id !== E2E_THRESHOLD_CANDIDATE_ID) {
    return NextResponse.json({ error: 'Ukjent kandidat i E2E.' }, { status: 404 });
  }

  const result = e2eCreateThresholdPollDraft();
  return NextResponse.json(result);
}