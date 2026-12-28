import { NextResponse } from 'next/server';
import { adminDriftE2eExcludedWorkflowId } from '@/lib/admin/drift/e2e-fixtures';
import { isAdminDriftE2eMode } from '@/lib/admin/drift/e2e-mode';

export const dynamic = 'force-dynamic';

export async function POST(
  _request: Request,
  context: { params: Promise<{ workflowId: string }> },
) {
  if (!isAdminDriftE2eMode()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  const { workflowId } = await context.params;
  if (workflowId === adminDriftE2eExcludedWorkflowId) {
    return NextResponse.json({ error: 'Workflow finnes ikke eller er utelatt.' }, { status: 404 });
  }
  return NextResponse.json(
    { error: 'Manuell kjøring via n8n API er ikke tilgjengelig på denne instansen.' },
    { status: 501 },
  );
}