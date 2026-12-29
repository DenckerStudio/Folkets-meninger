import { z } from 'zod';
import { verifyOpsSecret } from '@/lib/ops-auth';
import { ingestBlogSomeDraftFromOps } from '@/lib/admin/publishing-studio/some-motor/blog-some-ingest-ops';
import { createAutoSomeDraftIfAbsent } from '@/lib/admin/publishing-studio/service';
import { PUBLISHING_SOME_CHANNELS } from '@/lib/admin/publishing-studio/channels';
import { buildSomeDraftStorageQualityFields } from '@/lib/admin/publishing-studio/some-quality-storage';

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

  const result = await ingestBlogSomeDraftFromOps(parsed.data);
  if (!result.ok) {
    return Response.json(
      { ok: false, error: result.error, qualityGate: result.qualityGate ?? null },
      { status: 422 },
    );
  }

  if (result.dryRun) {
    return Response.json({ ok: true, dryRun: true, preview: result });
  }

  const storage = buildSomeDraftStorageQualityFields({
    channel: parsed.data.channel,
    bodyText: result.bodyText,
    linkUrl: result.linkUrl,
    hashtags: ['#FolketsMeninger'],
    threadParts: result.threadParts,
    relatedKind: 'blog',
    relatedId: parsed.data.slug,
    generationFingerprint: result.generationFingerprint,
    internalFactReceipt: { cmsId: parsed.data.cms_id, sources: [{ url: result.linkUrl }] },
    sourceCorpus: parsed.data.body_markdown,
  });

  const inserted = await createAutoSomeDraftIfAbsent(
    {
      channel: parsed.data.channel,
      body_text: result.bodyText,
      link_url: result.linkUrl,
      hashtags: ['#FolketsMeninger'],
      related_kind: 'blog',
      related_id: parsed.data.slug,
      related_title: parsed.data.title,
      generation_fingerprint: result.generationFingerprint,
      auto_source_kind: 'blog',
      internal_fact_receipt: { cmsId: parsed.data.cms_id },
      case_key: storage.case_key,
      thread_parts: result.threadParts,
      quality_gate: result.qualityGate,
    },
    null,
  );

  if (inserted.tableMissing) {
    return Response.json({ error: 'Tabellen publishing_some_drafts mangler.' }, { status: 503 });
  }
  if (inserted.status === 'duplicate') {
    return Response.json({ ok: true, duplicate: true, draft: inserted.draft });
  }
  if (inserted.status !== 'created') {
    return Response.json({ error: inserted.error ?? 'Lagring feilet' }, { status: 500 });
  }

  return Response.json({ ok: true, draft: inserted.draft });
}