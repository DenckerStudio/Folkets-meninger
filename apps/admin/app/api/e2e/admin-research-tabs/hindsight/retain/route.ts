import { NextResponse } from 'next/server';
import { isResearchTabsE2eMode } from '@/lib/admin/research/tabs-e2e-mode';

export const dynamic = 'force-dynamic';

export async function POST() {
  if (!isResearchTabsE2eMode()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  return NextResponse.json({ ok: true, retained: true });
}