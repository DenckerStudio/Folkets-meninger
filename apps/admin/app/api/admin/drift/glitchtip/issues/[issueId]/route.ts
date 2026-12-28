import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import {
  updateDriftGlitchTipIssue,
  type GlitchTipIssueDisposition,
} from '@/lib/admin/drift/glitchtip-issues';

export const dynamic = 'force-dynamic';

function parseDisposition(raw: string | null | undefined): GlitchTipIssueDisposition | null {
  if (raw === 'resolved' || raw === 'ignored') return raw;
  return null;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ issueId: string }> },
) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { issueId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const disposition =
    body && typeof body === 'object'
      ? parseDisposition((body as { disposition?: string }).disposition)
      : null;
  if (!disposition) {
    return NextResponse.json({ error: 'Ugyldig disposition (resolved eller ignored).' }, { status: 400 });
  }

  const result = await updateDriftGlitchTipIssue(issueId, disposition);
  if (!result.ok) {
    return NextResponse.json({ error: result.message }, { status: result.status });
  }

  return NextResponse.json({ ok: true });
}