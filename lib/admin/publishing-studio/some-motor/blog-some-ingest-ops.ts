import type { PublishingSomeChannel } from '@/lib/admin/publishing-studio/channels';
import { resolveSomeCaseKey } from '@/lib/admin/publishing-studio/some-motor/case-key';
import { threadPartsToPrimaryBody } from '@/lib/admin/publishing-studio/some-motor/compose-thread';
import { composeSomeThreadWithOptionalLlm } from '@/lib/admin/publishing-studio/some-motor/compose-thread-llm';
import { blogChannelGenerationFingerprint } from '@/lib/admin/publishing-studio/some-motor/generation-fingerprint';
import { buildBlogSomeBundle } from '@/lib/admin/publishing-studio/some-motor/blog-some-corpus';
import { buildCorpusMapForIssueIds } from '@/lib/admin/publishing-studio/some-motor/issue-corpus';
import { verifySomeLinkShowsArticle } from '@/lib/admin/publishing-studio/some-motor/link-verify';
import { runSomeQualityGates } from '@/lib/admin/publishing-studio/some-motor/quality-gates';
import { createShlinkShortUrlSequential } from '@/lib/admin/publishing-studio/some-motor/short-link';
import { rejectInternalOrLowQualityBlogSomeBody } from '@/lib/admin/publishing-studio/some-motor/blog-ingest-body-validation';
import {
  mergeBlogComposeReceipt,
  someDraftAllowsBlogBackgroundCompose,
} from '@/lib/admin/publishing-studio/some-motor/some-draft-auto-guard';
import {
  findSomeDraftByGenerationFingerprint,
  getSomeDraftForAdmin,
  updateAutoSomeDraftContentIfUnchanged,
  type SomeDraftRow,
} from '@/lib/admin/publishing-studio/service';
import { buildSomeDraftStorageQualityFields } from '@/lib/admin/publishing-studio/some-quality-storage';
import { listPublishedBlogPosts } from '@/lib/blog/service';
import { PUBLIC_APP_URL, routes } from '@/lib/routes';

export type BlogSomeOpsIngestBody = {
  cms_id: string;
  slug: string;
  title: string;
  excerpt?: string;
  body_markdown?: string;
  channel: PublishingSomeChannel;
  /** Når satt: ikke lagre, bare forhåndsvis. */
  dry_run?: boolean;
};

export type BlogSomePreparedContext = {
  cmsId: string;
  slug: string;
  title: string;
  channel: PublishingSomeChannel;
  corpus: string;
  suggestedLead: string;
  linkUrl: string;
  publicUrl: string;
  issueId: string | null;
  generationFingerprint: string;
};

export type BlogSomeOpsIngestResult =
  | {
      ok: true;
      dryRun: boolean;
      generationFingerprint: string;
      caseKey: string | null;
      bodyText: string;
      threadParts: Array<{ partIndex: number; bodyText: string }>;
      linkUrl: string;
      qualityGate: { ok: boolean; reasons: string[]; checkedAt: string };
    }
  | { ok: false; error: string; qualityGate?: { ok: boolean; reasons: string[] } };

export type { BlogSomeComposeReceiptStatus } from '@/lib/admin/publishing-studio/some-motor/some-draft-auto-guard';
export { blogComposeStatusFromReceipt } from '@/lib/admin/publishing-studio/some-motor/some-draft-auto-guard';

export async function prepareBlogSomeIngestContext(
  body: BlogSomeOpsIngestBody,
): Promise<{ ok: true; ctx: BlogSomePreparedContext } | { ok: false; error: string }> {
  const slug = body.slug.trim();
  const channel = body.channel;
  if (!slug) return { ok: false, error: 'Mangler slug.' };

  const posts = await listPublishedBlogPosts(80).catch(() => []);
  const post = posts.find((p) => p.slug === slug);
  const publicUrl = `${PUBLIC_APP_URL}${routes.bloggPost(slug)}`;

  let corpus = [body.title, body.excerpt, body.body_markdown].filter(Boolean).join('\n\n');
  let suggestedLead = body.excerpt?.trim() || body.title.trim();
  let issueId = post?.related_sak_ids?.[0]?.trim() ?? null;

  if (post) {
    const bundle = buildBlogSomeBundle(post);
    if (bundle.ok) {
      corpus = bundle.sourceCorpus;
      suggestedLead = bundle.suggestedBody;
      issueId = post.related_sak_ids?.[0]?.trim() ?? issueId;
    }
  }

  if (issueId) {
    const map = await buildCorpusMapForIssueIds([issueId]);
    const enriched = map.get(issueId);
    if (enriched) {
      corpus = `${corpus}\n\n${enriched.corpus}`;
      if (enriched.suggestedLead) suggestedLead = enriched.suggestedLead;
    }
  }

  const rejection = rejectInternalOrLowQualityBlogSomeBody(suggestedLead);
  if (rejection) {
    return { ok: false, error: rejection };
  }

  let linkUrl = publicUrl;
  const short = await createShlinkShortUrlSequential(publicUrl, { tags: ['some', 'blog'] });
  if (short.ok) linkUrl = short.shortUrl.shortUrl;

  const generationFingerprint = blogChannelGenerationFingerprint(
    { fingerprint: `blog:${slug}` },
    channel,
  );

  return {
    ok: true,
    ctx: {
      cmsId: body.cms_id,
      slug,
      title: body.title,
      channel,
      corpus,
      suggestedLead,
      linkUrl,
      publicUrl,
      issueId,
      generationFingerprint,
    },
  };
}

export async function composeBlogSomeThreadFromPrepared(
  ctx: BlogSomePreparedContext,
): Promise<BlogSomeOpsIngestResult> {
  const threadResult = await composeSomeThreadWithOptionalLlm({
    channel: ctx.channel,
    corpus: ctx.corpus,
    lead: ctx.suggestedLead,
    linkUrl: ctx.linkUrl,
    hashtags: ['#FolketsMeninger'],
    generationFingerprint: ctx.generationFingerprint,
    internalFactReceipt: {
      cmsId: ctx.cmsId,
      sources: [{ url: ctx.publicUrl, label: 'Blogg' }],
    },
    relatedTitle: ctx.title,
  });
  if (!threadResult.ok) {
    return {
      ok: false,
      error: threadResult.flagReason ?? 'Kilden støtter ikke en god tråd.',
    };
  }
  const threadParts = threadResult.parts;
  const primaryBody = threadPartsToPrimaryBody(threadParts);
  if (!primaryBody) {
    return { ok: false, error: 'Kunne ikke komponere trådtekst fra bloggkilden.' };
  }

  const linkCheck = await verifySomeLinkShowsArticle(ctx.linkUrl);
  const caseKey =
    ctx.issueId != null
      ? `sak:${ctx.issueId}`
      : resolveSomeCaseKey({
          relatedKind: 'blog',
          relatedId: ctx.slug,
          issueId: ctx.issueId,
        });

  const qualityGate = runSomeQualityGates({
    channel: ctx.channel,
    bodyText: primaryBody,
    linkUrl: ctx.linkUrl,
    hashtags: ['#FolketsMeninger'],
    threadParts,
    sourceCorpus: ctx.corpus,
    generationFingerprint: ctx.generationFingerprint,
    caseKey,
    canonicalCaseKey: caseKey,
    linkReachable: linkCheck.ok,
    internalFactReceipt: {
      cmsId: ctx.cmsId,
      sources: [{ url: ctx.publicUrl, label: 'Blogg' }],
    },
    relatedTitle: ctx.title,
  });

  if (!qualityGate.ok) {
    return {
      ok: false,
      error: qualityGate.reasons[0] ?? 'Kvalitetssperre.',
      qualityGate: { ok: false, reasons: qualityGate.reasons },
    };
  }

  return {
    ok: true,
    dryRun: false,
    generationFingerprint: ctx.generationFingerprint,
    caseKey,
    bodyText: primaryBody,
    threadParts,
    linkUrl: ctx.linkUrl,
    qualityGate,
  };
}

export async function ingestBlogSomeDraftFromOps(
  body: BlogSomeOpsIngestBody,
): Promise<BlogSomeOpsIngestResult> {
  const prepared = await prepareBlogSomeIngestContext(body);
  if (!prepared.ok) {
    return { ok: false, error: prepared.error };
  }
  const composed = await composeBlogSomeThreadFromPrepared(prepared.ctx);
  if (!composed.ok) return composed;
  return { ...composed, dryRun: body.dry_run === true };
}

export async function findBlogSomeDraftForIngest(ctx: BlogSomePreparedContext) {
  return findSomeDraftByGenerationFingerprint(ctx.channel, ctx.generationFingerprint);
}

export function blogSomeStubThreadParts(lead: string): Array<{ partIndex: number; bodyText: string }> {
  const text = lead.trim() || 'Trådtekst genereres …';
  return [{ partIndex: 0, bodyText: text }];
}

async function tryPersistBlogComposePatch(
  draftId: string,
  buildPatch: (draft: SomeDraftRow) => {
    body_text?: string;
    link_url?: string | null;
    thread_parts?: unknown;
    quality_gate?: unknown;
    case_key?: string | null;
    internal_fact_receipt?: Record<string, unknown>;
  } | null,
): Promise<boolean> {
  const loaded = await getSomeDraftForAdmin(draftId);
  if (!loaded.draft || !someDraftAllowsBlogBackgroundCompose(loaded.draft)) return false;
  const patch = buildPatch(loaded.draft);
  if (!patch) return false;
  const result = await updateAutoSomeDraftContentIfUnchanged(
    loaded.draft.id,
    loaded.draft.updatedAt,
    patch,
  );
  if (!result.ok) {
    console.error('[blog-some-ingest] could not persist compose patch', result.error);
    return false;
  }
  if (!result.updated) {
    console.info('[blog-some-ingest] skipped compose write — draft changed concurrently');
  }
  return result.updated;
}

async function applyBlogComposeFailure(
  draftId: string,
  ctx: BlogSomePreparedContext,
  message: string,
  extraReasons: string[] = [],
): Promise<void> {
  const reasons = [message, ...extraReasons].filter(Boolean);
  await tryPersistBlogComposePatch(draftId, (draft) => ({
    quality_gate: {
      ok: false,
      reasons,
      checkedAt: new Date().toISOString(),
    },
    internal_fact_receipt: mergeBlogComposeReceipt(draft.internalFactReceipt, {
      cmsId: ctx.cmsId,
      blogComposeStatus: 'failed',
      blogComposeError: message,
    }),
  }));
}

export async function completeBlogSomeDraftCompose(draftId: string, ctx: BlogSomePreparedContext): Promise<void> {
  try {
    const loaded = await getSomeDraftForAdmin(draftId);
    if (loaded.tableMissing || !loaded.draft) return;
    if (!someDraftAllowsBlogBackgroundCompose(loaded.draft)) return;

    const composed = await composeBlogSomeThreadFromPrepared(ctx);
    if (!composed.ok) {
      await applyBlogComposeFailure(
        draftId,
        ctx,
        composed.error,
        composed.qualityGate?.reasons ?? [],
      );
      return;
    }

    const storage = buildSomeDraftStorageQualityFields({
      channel: ctx.channel,
      bodyText: composed.bodyText,
      linkUrl: composed.linkUrl,
      hashtags: ['#FolketsMeninger'],
      threadParts: composed.threadParts,
      relatedKind: 'blog',
      relatedId: ctx.slug,
      generationFingerprint: composed.generationFingerprint,
      internalFactReceipt: { cmsId: ctx.cmsId, sources: [{ url: ctx.publicUrl, label: 'Blogg' }] },
      sourceCorpus: ctx.corpus,
    });

    await tryPersistBlogComposePatch(draftId, (draft) => ({
      body_text: composed.bodyText,
      link_url: composed.linkUrl,
      thread_parts: composed.threadParts,
      case_key: storage.case_key,
      quality_gate: composed.qualityGate,
      internal_fact_receipt: mergeBlogComposeReceipt(draft.internalFactReceipt, {
        cmsId: ctx.cmsId,
        blogComposeStatus: 'ready',
        blogComposeError: null,
        sources: [{ url: ctx.publicUrl, label: 'Blogg' }],
      }),
    }));
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Uventet feil under trådgenerering.';
    console.error('[blog-some-ingest] background compose failed', error);
    await applyBlogComposeFailure(draftId, ctx, message);
  }
}