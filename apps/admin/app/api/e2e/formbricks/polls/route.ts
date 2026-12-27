import { NextResponse } from 'next/server';
import { z } from 'zod';
import { assertFormbricksE2eApiEnabled } from '@/lib/admin/formbricks/e2e-api-guard';
import { normalizeFormbricksPollDraftFields } from '@/lib/admin/formbricks/poll-draft-fields';
import { updateCitizenPollDraftText } from '@/lib/polls/update-citizen-poll-draft';

export const dynamic = 'force-dynamic';

const patchSchema = z
  .object({
    id: z.string().trim().min(1).max(120),
    action: z.literal('update_draft'),
    fields: z.object({
      headline: z.string(),
      question: z.string(),
      summary: z.string(),
    }),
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

  const normalized = normalizeFormbricksPollDraftFields(parsed.data.fields);
  if (!normalized.ok) {
    return NextResponse.json({ error: normalized.error }, { status: 400 });
  }

  const result = await updateCitizenPollDraftText(parsed.data.id, normalized.value);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ ok: true, action: 'update_draft', id: parsed.data.id });
}