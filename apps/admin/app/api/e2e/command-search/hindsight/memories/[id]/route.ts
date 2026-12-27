import { NextResponse } from 'next/server';
import { ADMIN_COMMAND_E2E_IDS } from '@/lib/admin/command-search/e2e-fixtures';
import { isAdminCommandSearchE2eMode } from '@/lib/admin/command-search/e2e-mode';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  if (!isAdminCommandSearchE2eMode()) {
    return NextResponse.json({ error: 'Ikke tilgjengelig' }, { status: 404 });
  }

  const { id } = await context.params;
  if (id !== ADMIN_COMMAND_E2E_IDS.memory) {
    return NextResponse.json({ error: 'Minnet ble ikke funnet' }, { status: 404 });
  }

  return NextResponse.json({
    memory: {
      id: ADMIN_COMMAND_E2E_IDS.memory,
      text: 'E2E: avtale om manuell publisering',
      documentId: 'e2e-doc',
    },
  });
}