import { after } from 'next/server';
import { z } from 'zod';
import { verifyOpsSecret } from '@/lib/ops-auth';
import {
  blogSomeStubThreadParts,
  completeBlogSomeDraftCompose,
  findBlogSomeDraftForIngest,
  ingestBlogSomeDraftFromOps,
  prepareBlogSomeIngestContext,
} from '@/lib/admin/publishing-studio/some-motor/blog-some-ingest-ops';
import { resolveBlogIngestComposeDisposition } from '@/lib/admin/publishing-studio/some-motor/some-draft-auto-guard';
import { createAutoSomeDraftIfAbsent } from '@/lib/admin/publishing-studio/service';
import { PUBLISHING_SOME_CHANNELS } from '@/lib/admin/publishing-studio/channels';

export const dynamic = 'force-dynamic';

const bodySchema = z
  .object({
    cms_id: z.string().min(1).max(80),
    slug: z.string().min(1).max(200),
    title: z.string().min(1).max(300),
    excerpt: z.string().max(500).optional(),
    body_markdown: z.string().max(120_000).optional(),
    channel: z.enum(PUBLISHING_SOME_CHANNELS),
    dry_run: z.boolean().optional(),
  })
  .strict();

function scheduleBlogBackgroundCompose(draftId: string, ctx: Parameters<typeof completeBlogSomeDraftCompose>[1]) {
  return after(() => completeBlogSomeDraftCompose(draftId, ctx));
}

export async function POST(request: Request) {
  const auth = verifyOpsSecret(request);
  if (!auth.ok) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let parsedJson: unknown;
  try {
    parsedJson = await request.json();
  } catch {
    return Response.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(parsedJson);
  if (!parsed.success) {
    return Response.json({ error: 'Ugyldig forespørsel' }, { status: 400 });
  }

  if (parsed.data.dry_run === true) {
    const result = await ingestBlogSomeDraftFromOps(parsed.data);
    if (!result.ok) {
      return Response.json(
        { ok: false, error: result.error, qualityGate: result.qualityGate ?? null },
        { status: 422 },
      );
    }
    return Response.json({ ok: true, dryRun: true, preview: result });
  }

  const prepared = await prepareBlogSomeIngestContext(parsed.data);
  if (!prepared.ok) {
    return Response.json({ ok: false, error: prepared.error }, { status: 422 });
  }
  const { ctx } = prepared;

  const existing = await findBlogSomeDraftForIngest(ctx);
  if (existing) {
    const disposition = resolveBlogIngestComposeDisposition(existing.internalFactReceipt ?? {});
    if (disposition === 'duplicate') {
      return Response.json({ ok: true, duplicate: true, draft: existing });
    }
    if (disposition === 'composing') {
      return Response.json({ ok: true, composing: true, draft: existing });
    }
    scheduleBlogBackgroundCompose(existing.id, ctx);
    return Response.json({ ok: true, composing: true, retry: true, draft: existing });
  }

  const stubParts = blogSomeStubThreadParts(ctx.suggestedLead);
  const stubBody = stubParts[0]?.bodyText ?? ctx.suggestedLead;
  const pendingGate = {
    ok: false,
    reasons: ['Trådtekst genereres.'],
    checkedAt: new Date().toISOString(),
  };

  const inserted = await createAutoSomeDraftIfAbsent(
    {
      channel: ctx.channel,
      body_text: stubBody,
      link_url: ctx.linkUrl,
      hashtags: ['#FolketsMeninger'],
      related_kind: 'blog',
      related_id: ctx.slug,
      related_title: ctx.title,
      generation_fingerprint: ctx.generationFingerprint,
      auto_source_kind: 'blog',
      internal_fact_receipt: { cmsId: parsed.data.cms_id, blogComposeStatus: 'pending' },
      case_key: ctx.issueId != null ? `sak:${ctx.issueId}` : null,
      thread_parts: stubParts,
      quality_gate: pendingGate,
    },
    null,
  );

  if (inserted.tableMissing) {
    return Response.json({ error: 'Tabellen publishing_some_drafts mangler.' }, { status: 503 });
  }
  if (inserted.status === 'duplicate' && inserted.draft) {
    const disposition = resolveBlogIngestComposeDisposition(inserted.draft.internalFactReceipt ?? {});
    if (disposition === 'duplicate') {
      return Response.json({ ok: true, duplicate: true, draft: inserted.draft });
    }
    if (disposition === 'composing') {
      return Response.json({ ok: true, composing: true, duplicate: true, draft: inserted.draft });
    }
    scheduleBlogBackgroundCompose(inserted.draft.id, ctx);
    return Response.json({ ok: true, composing: true, retry: true, draft: inserted.draft });
  }
  if (inserted.status !== 'created' || !inserted.draft) {
    return Response.json({ error: inserted.error ?? 'Lagring feilet' }, { status: 500 });
  }

  scheduleBlogBackgroundCompose(inserted.draft.id, ctx);
  return Response.json({ ok: true, composing: true, draft: inserted.draft }, { status: 202 });
}