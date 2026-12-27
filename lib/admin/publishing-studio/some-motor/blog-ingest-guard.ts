import { rejectInternalOrLowQualityBlogSomeBody } from '@/lib/admin/publishing-studio/some-motor/blog-ingest-body-validation';
import {
  buildBlogSomeBundle,
  isVagueSomeBody,
} from '@/lib/admin/publishing-studio/some-motor/blog-some-corpus';
import { buildCorpusMapForIssueIds } from '@/lib/admin/publishing-studio/some-motor/issue-corpus';
import { listPublishedBlogPosts } from '@/lib/blog/service';
import { composeSomeMotorPost } from '@/lib/admin/publishing-studio/some-motor/compose-post';
import { runSomeMotorEditorialGuard } from '@/lib/admin/publishing-studio/some-motor/editorial-guard';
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

  const vague = post ? isVagueSomeBody(input.body_text, post.title) : isVagueSomeBody(input.body_text);
  if (vague && !post) {
    return {
      ok: false,
      error: 'Teksten er for vag — trenger konkret innhold fra blogginnlegget.',
    };
  }

  if (post && vague) {
    const bundle = buildBlogSomeBundle(post);
    if (!bundle.ok) {
      return { ok: false, error: bundle.reason };
    }

    let llmFactsBlock = bundle.sourceCorpus;
    let deterministicTemplate = bundle.suggestedBody;
    const issueId = post.related_sak_ids?.[0]?.trim();
    if (issueId) {
      const corpusById = await buildCorpusMapForIssueIds([issueId]);
      const enriched = corpusById.get(issueId);
      if (enriched) {
        llmFactsBlock = `${bundle.sourceCorpus}\n\n${enriched.corpus}`;
        if (enriched.suggestedLead) {
          deterministicTemplate = enriched.suggestedLead;
        }
      }
    }

    const composed = await composeSomeMotorPost({
      channel: input.channel,
      linkUrl: input.link_url ?? null,
      deterministicTemplate,
      llmFactsBlock,
      skipLlm: false,
    });

    const body = composed.bodyText.trim();
    const guard = runSomeMotorEditorialGuard({
      postText: composed.composedPreview,
      sourceCorpus: llmFactsBlock,
    });

    if (
      !body ||
      isVagueSomeBody(body, post.title) ||
      !guard.ok
    ) {
      return {
        ok: false,
        error:
          'Kunne ikke lage et konkret innlegg fra bloggen — utkast avvist (manglende fakta eller redaksjonell sjekk).',
      };
    }

    return { ok: true, body_text: body, enriched: true };
  }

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

  const blogFacts = post ? buildBlogSomeBundle(post) : null;
  const llmFactsBlock = blogFacts?.ok
    ? `${blogFacts.sourceCorpus}\n\n${corpus.corpus}`
    : `${corpus.corpus}\nBlogg: ${post?.title ?? slug}`;

  const composed = await composeSomeMotorPost({
    channel: input.channel,
    linkUrl: input.link_url ?? null,
    deterministicTemplate: corpus.suggestedLead,
    llmFactsBlock,
    skipLlm: false,
  });

  if (!composed.bodyText.trim() || composed.bodyText.trim() === input.body_text.trim()) {
    return { ok: true, body_text: input.body_text, enriched: false };
  }

  return { ok: true, body_text: composed.bodyText.trim(), enriched: true };
}