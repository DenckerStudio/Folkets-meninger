import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { loadDriftGlitchTipIssues } from '@/lib/admin/drift/glitchtip-issues';
import type { GlitchTipProjectFilter } from '@/lib/admin/drift/types';

export const dynamic = 'force-dynamic';

function parseProjectFilter(raw: string | null): GlitchTipProjectFilter {
  switch (raw?.trim()) {
    case 'fm-web':
      return 'fm-web';
    case 'fm-admin':
      return 'fm-admin';
    default:
      return 'alle';
  }
}

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const url = new URL(request.url);
  const filter = parseProjectFilter(url.searchParams.get('prosjekt'));
  const payload = await loadDriftGlitchTipIssues(filter);
  return NextResponse.json(payload);
}