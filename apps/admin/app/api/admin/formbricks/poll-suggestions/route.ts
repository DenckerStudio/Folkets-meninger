import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin/gate';
import {
  approveFormbricksPollSuggestion,
  dismissFormbricksPollSuggestion,
  updateFormbricksPollSuggestion,
} from '@/lib/admin/formbricks/approve-poll-suggestion';
import { normalizeFormbricksPollDraftFields } from '@/lib/admin/formbricks/poll-draft-fields';

export const dynamic = 'force-dynamic';

const fieldsSchema = z.object({
  headline: z.string(),
  question: z.string(),
  summary: z.string(),
});

const patchSchema = z.discriminatedUnion('action', [
  z
    .object({
      id: z.string().trim().min(1).max(120),
      action: z.literal('approve'),
    })
    .strict(),
  z
    .object({
      id: z.string().trim().min(1).max(120),
      action: z.literal('dismiss'),
    })
    .strict(),
  z
    .object({
      id: z.string().trim().min(1).max(120),
      action: z.literal('update'),
      fields: fieldsSchema,
    })
    .strict(),
]);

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

  if (action === 'update') {
    const normalized = normalizeFormbricksPollDraftFields(parsed.data.fields);
    if (!normalized.ok) {
      return NextResponse.json({ error: normalized.error }, { status: 400 });
    }
    const result = await updateFormbricksPollSuggestion(id, normalized.value);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ ok: true, action });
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