import { NextResponse } from 'next/server';
import { isResearchTabsE2eMode } from '@/lib/admin/research/tabs-e2e-mode';
import { e2eHindsightOverview } from '@/lib/admin/mobile-phase1/e2e-fixtures';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isResearchTabsE2eMode()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  return NextResponse.json(e2eHindsightOverview);
}