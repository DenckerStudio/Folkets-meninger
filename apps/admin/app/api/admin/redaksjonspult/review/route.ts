import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin/gate';
import { isBlogDraftEditConfigured } from '@/lib/admin/blog-draft-edit';
import { patchBlogDraftReviewState } from '@/lib/admin/redaksjonspult/blog-review-state';
import { loadEditorialReviewDetail } from '@/lib/admin/redaksjonspult/review-detail';
import { isGodkjenningQueueE2eMode } from '@/lib/admin/godkjenning/e2e-mode';
import { e2eLoadGodkjenningReviewDetail } from '@/lib/admin/godkjenning/e2e-queue-store';

export const dynamic = 'force-dynamic';

const querySchema = z.object({
  item: z.string().trim().min(1).max(400),
});

const patchSchema = z
  .object({
    item: z.string().trim().min(1).max(400),
    action: z.enum(['set_review_state']),
    reviewState: z.enum(['til_vurdering', 'ny', 'avvist']),
  })
  .strict();

export async function GET(request: Request) {
  const url = new URL(request.url);
  const parsed = querySchema.safeParse({ item: url.searchParams.get('item') });
  if (!parsed.success) {
    return NextResponse.json({ error: 'Mangler eller ugyldig utkast.' }, { status: 400 });
  }

  if (isGodkjenningQueueE2eMode()) {
    const detail = e2eLoadGodkjenningReviewDetail(parsed.data.item);
    if (!detail) {
      return NextResponse.json({ error: 'Fant ikke utkastet.' }, { status: 404 });
    }
    return NextResponse.json({ detail, editEnabled: true });
  }

  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const detail = await loadEditorialReviewDetail(parsed.data.item, {
      editEnabled: isBlogDraftEditConfigured(),
    });
    if (!detail) {
      return NextResponse.json({ error: 'Fant ikke utkastet.' }, { status: 404 });
    }
    return NextResponse.json({ detail, editEnabled: isBlogDraftEditConfigured() });
  } catch (error) {
    console.error('[redaksjonspult] review detail failed', error);
    return NextResponse.json({ error: 'Kunne ikke hente utkastet.' }, { status: 500 });
  }
}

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

  const keyParsed = parsed.data.item;
  const detail = await loadEditorialReviewDetail(keyParsed);
  if (!detail || detail.kind !== 'blog') {
    return NextResponse.json({ error: 'Handlingen gjelder bare bloggutkast.' }, { status: 400 });
  }

  if (parsed.data.action === 'set_review_state') {
    const result = await patchBlogDraftReviewState(detail.draft.id, parsed.data.reviewState);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Ukjent handling' }, { status: 400 });
}