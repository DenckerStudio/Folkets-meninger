import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin/gate';
import {
  dismissIssueContentDraftFromQueue,
  listIssueContentDraftsForAdminReview,
  setIssueContentDraftPublished,
} from '@/lib/issue-content-drafts/admin-service';

export const dynamic = 'force-dynamic';

const publishSchema = z
  .object({
    issueId: z.string().trim().min(1).max(200),
    published: z.boolean(),
  })
  .strict();

const dismissSchema = z
  .object({
    action: z.literal('dismiss_queue'),
    issueId: z.string().trim().min(1).max(200),
  })
  .strict();

const patchSchema = z.union([publishSchema, dismissSchema]);

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: 'Serveren er ikke konfigurert' }, { status: 503 });
  }

  try {
    const items = await listIssueContentDraftsForAdminReview();
    return NextResponse.json({ items });
  } catch {
    return NextResponse.json({ error: 'Kunne ikke hente sak-utkast.' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: 'Serveren er ikke konfigurert' }, { status: 503 });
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

  if ('action' in parsed.data && parsed.data.action === 'dismiss_queue') {
    const result = await dismissIssueContentDraftFromQueue(parsed.data.issueId);
    if (!result.ok) {
      const status = result.error === 'not_found' ? 404 : 500;
      return NextResponse.json({ error: 'Kunne ikke avvise sak-utkastet.' }, { status });
    }
    return NextResponse.json({ ok: true });
  }

  if (!('published' in parsed.data)) {
    return NextResponse.json({ error: 'Ugyldig forespørsel' }, { status: 400 });
  }

  const result = await setIssueContentDraftPublished(
    auth.userId,
    parsed.data.issueId,
    parsed.data.published,
  );
  if (!result.ok) {
    const status =
      result.error === 'not_found'
        ? 404
        : result.error === 'missing_seo_description'
          ? 400
          : 500;
    const message =
      result.error === 'missing_seo_description'
        ? 'SEO-utkast mangler — publisering er ikke mulig.'
        : 'Kunne ikke oppdatere publisering.';
    return NextResponse.json({ error: message }, { status });
  }

  return NextResponse.json({ ok: true });
}