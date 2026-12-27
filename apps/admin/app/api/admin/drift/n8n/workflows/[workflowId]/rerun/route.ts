import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { runN8nWorkflowManually } from '@/lib/admin/drift/n8n-folkets';

export const dynamic = 'force-dynamic';

export async function POST(
  _request: Request,
  context: { params: Promise<{ workflowId: string }> },
) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { workflowId } = await context.params;
  const result = await runN8nWorkflowManually(workflowId);
  if (!result.ok) {
    return NextResponse.json({ error: result.message }, { status: result.status });
  }

  return NextResponse.json({ ok: true, executionId: result.executionId });
}