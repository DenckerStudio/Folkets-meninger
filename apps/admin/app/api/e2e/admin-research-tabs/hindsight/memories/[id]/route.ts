import { NextResponse } from 'next/server';
import { isResearchTabsE2eMode } from '@/lib/admin/research/tabs-e2e-mode';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  if (!isResearchTabsE2eMode()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  const { id } = await context.params;
  return NextResponse.json({
    memory: {
      id,
      text: 'E2E: Valgt minne for research fanen.',
      documentId: 'e2e-doc-focus',
    },
  });
}