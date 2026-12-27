import { rejectInternalOrLowQualityBlogSomeBody } from '@/lib/admin/publishing-studio/some-motor/blog-ingest-body-validation';
import { buildCorpusMapForIssueIds } from '@/lib/admin/publishing-studio/some-motor/issue-corpus';
import { listPublishedBlogPosts } from '@/lib/blog/service';
import { composeSomeMotorPost } from '@/lib/admin/publishing-studio/some-motor/compose-post';
import type { PublishingSomeChannel } from '@/lib/admin/publishing-studio/channels';

export { rejectInternalOrLowQualityBlogSomeBody } from '@/lib/admin/publishing-studio/some-motor/blog-ingest-body-validation';

export type BlogSomeIngestInput = {
  channel: PublishingSomeChannel;
  body_text: string;
  related_kind?: string | null;
  related_id?: string | null;
  link_url?: string | null;
};

export type BlogSomeIngestResult =
  | { ok: true; body_text: string; enriched: boolean }
  | { ok: false; error: string };

function isBlogSomeDraft(input: BlogSomeIngestInput): boolean {
  return input.related_kind === 'blog' && Boolean(input.related_id?.trim());
}

export async function normalizeBlogSomeDraftBody(
  input: BlogSomeIngestInput,
): Promise<BlogSomeIngestResult> {
  if (!isBlogSomeDraft(input)) {
    return { ok: true, body_text: input.body_text, enriched: false };
  }

  const rejection = rejectInternalOrLowQualityBlogSomeBody(input.body_text);
  if (rejection) {
    return { ok: false, error: rejection };
  }

  const slug = input.related_id!.trim();
  const posts = await listPublishedBlogPosts(60).catch(() => []);
  const post = posts.find((p) => p.slug === slug);
  const issueId = post?.related_sak_ids?.[0]?.trim();
  if (!issueId) {
    return { ok: true, body_text: input.body_text, enriched: false };
  }

  const corpusById = await buildCorpusMapForIssueIds([issueId]);
  const corpus = corpusById.get(issueId);
  if (!corpus) {
    return { ok: true, body_text: input.body_text, enriched: false };
  }

  const hasSubstance =
    /\b(forslag|vedtak|innstilling|komité|storting|høring|stemte|frist)\b/i.test(input.body_text);
  if (hasSubstance) {
    return { ok: true, body_text: input.body_text, enriched: false };
  }

  const composed = await composeSomeMotorPost({
    channel: input.channel,
    linkUrl: input.link_url ?? null,
    deterministicTemplate: corpus.suggestedLead,
    llmFactsBlock: `${corpus.corpus}\nBlogg: ${post?.title ?? slug}`,
    skipLlm: false,
  });

  if (!composed.bodyText.trim() || composed.bodyText.trim() === input.body_text.trim()) {
    return { ok: true, body_text: input.body_text, enriched: false };
  }

  return { ok: true, body_text: composed.bodyText.trim(), enriched: true };
}