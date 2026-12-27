import { NextResponse } from 'next/server';
import { z } from 'zod';
import { assertFormbricksE2eApiEnabled } from '@/lib/admin/formbricks/e2e-api-guard';
import {
  e2eApprovePollSuggestion,
  e2eDismissPollSuggestion,
} from '@/lib/admin/formbricks/e2e-poll-suggestion-store';

export const dynamic = 'force-dynamic';

const patchSchema = z
  .object({
    id: z.string().trim().min(1).max(120),
    action: z.enum(['approve', 'dismiss']),
  })
  .strict();

export async function PATCH(request: Request) {
  const guard = assertFormbricksE2eApiEnabled();
  if (!guard.ok) return guard.response;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Ugyldig forespørsel' }, { status: 400 });
  }

  const { id, action } = parsed.data;

  if (action === 'dismiss') {
    const ok = e2eDismissPollSuggestion(id);
    if (!ok) {
      return NextResponse.json({ error: 'Fant ikke ventende forslag' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, action });
  }

  const pollId = e2eApprovePollSuggestion(id);
  if (!pollId) {
    return NextResponse.json({ error: 'Fant ikke ventende forslag' }, { status: 404 });
  }
  return NextResponse.json({ ok: true, action, pollId });
}