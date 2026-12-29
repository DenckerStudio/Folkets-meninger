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

export async function ingestBlogSomeDraftFromOps(
  body: BlogSomeOpsIngestBody,
): Promise<BlogSomeOpsIngestResult> {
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

  const threadResult = await composeSomeThreadWithOptionalLlm({
    channel,
    corpus,
    lead: suggestedLead,
    linkUrl,
    hashtags: ['#FolketsMeninger'],
    generationFingerprint: blogChannelGenerationFingerprint({ fingerprint: `blog:${slug}` }, channel),
    internalFactReceipt: {
      cmsId: body.cms_id,
      sources: [{ url: publicUrl, label: 'Blogg' }],
    },
    relatedTitle: body.title,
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

  const linkCheck = await verifySomeLinkShowsArticle(linkUrl);
  const caseKey =
    issueId != null
      ? `sak:${issueId}`
      : resolveSomeCaseKey({
          relatedKind: 'blog',
          relatedId: slug,
          issueId,
        });

  const qualityGate = runSomeQualityGates({
    channel,
    bodyText: primaryBody,
    linkUrl,
    hashtags: ['#FolketsMeninger'],
    threadParts,
    sourceCorpus: corpus,
    generationFingerprint: blogChannelGenerationFingerprint({ fingerprint: `blog:${slug}` }, channel),
    caseKey,
    canonicalCaseKey: caseKey,
    linkReachable: linkCheck.ok,
    internalFactReceipt: {
      cmsId: body.cms_id,
      sources: [{ url: publicUrl, label: 'Blogg' }],
    },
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
    dryRun: body.dry_run === true,
    generationFingerprint: blogChannelGenerationFingerprint({ fingerprint: `blog:${slug}` }, channel),
    caseKey,
    bodyText: primaryBody,
    threadParts,
    linkUrl,
    qualityGate,
  };
}