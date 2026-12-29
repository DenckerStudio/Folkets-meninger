import { NextResponse } from 'next/server';
import { requireE2eModernization4aApi } from '@/lib/admin/modernization-4a/e2e-api-guard';
import { e2eSakTtsFixture } from '@/lib/admin/sak-poll/e2e-fixtures';

export const dynamic = 'force-dynamic';

export async function GET() {
  const guard = requireE2eModernization4aApi();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  return NextResponse.json(e2eSakTtsFixture());
}

export async function POST() {
  const guard = requireE2eModernization4aApi();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  const fixture = e2eSakTtsFixture();
  return NextResponse.json({
    message: 'Ny opplesning er generert (E2E).',
    audioPath: `${fixture.audioPath}?v=e2e`,
  });
}