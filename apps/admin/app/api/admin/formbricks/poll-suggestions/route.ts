import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin/gate';
import {
  approveFormbricksPollSuggestion,
  dismissFormbricksPollSuggestion,
} from '@/lib/admin/formbricks/approve-poll-suggestion';
import {
  e2eApprovePollSuggestion,
  e2eDismissPollSuggestion,
} from '@/lib/admin/formbricks/e2e-poll-suggestion-store';
import { isFormbricksE2eMode } from '@/lib/admin/formbricks/e2e-mode';

export const dynamic = 'force-dynamic';

const patchSchema = z
  .object({
    id: z.string().trim().min(1).max(120),
    action: z.enum(['approve', 'dismiss']),
  })
  .strict();

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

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

  if (isFormbricksE2eMode()) {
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

  if (action === 'dismiss') {
    const result = await dismissFormbricksPollSuggestion(id);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ ok: true, action });
  }

  const result = await approveFormbricksPollSuggestion({
    suggestionId: id,
    adminUserId: auth.userId,
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ ok: true, action, pollId: result.pollId });
}