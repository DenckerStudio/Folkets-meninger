import { NextResponse } from 'next/server';
import { isResearchTabsE2eMode } from '@/lib/admin/research/tabs-e2e-mode';

export const dynamic = 'force-dynamic';

export async function POST() {
  if (!isResearchTabsE2eMode()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  return NextResponse.json({
    ok: true,
    results: [
      {
        id: 'e2e-memory-1',
        text: 'E2E: Produktbeslutning om debattutkast og sakssøk.',
        documentId: 'e2e-doc-1',
      },
    ],
  });
}