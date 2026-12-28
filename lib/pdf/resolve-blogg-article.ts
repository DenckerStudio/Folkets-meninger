import { getPublishedBlogPostBySlug } from '@/lib/blog/service';
import { formatBlogDate } from '@/lib/blog/format';
import { mapPayloadSourcesToPublic } from '@/lib/blog/public-post-sources';
import { blogPostPath } from '@/lib/blog/urls';
import { CmsFetchError } from '@/lib/cms/cms-fetch-error';
import { formatLongDate } from '@/lib/format/date';
import { absoluteUrl } from '@/lib/seo/metadata';
import {
  type BloggArticlePdfModel,
  bloggArticleFingerprint,
  renderBloggArticlePdfHtml,
} from '@/lib/pdf/templates/blogg-article';
import { composeBlogPostUpdatesMarkdown, latestBlogPostUpdateTimestamp } from '@/lib/blog/post-update-display';
import { listVisibleBlogPostUpdatesForSlug } from '@/lib/blog/post-updates-read';

export type ResolvedBloggArticlePdf =
  | { ok: true; model: BloggArticlePdfModel; html: string; fingerprint: string; filename: string }
  | { ok: false; status: 404 | 503; error: string };

export async function resolveBloggArticlePdf(slug: string): Promise<ResolvedBloggArticlePdf> {
  const id = slug.trim();
  if (!id) {
    return { ok: false, status: 404, error: 'Ugyldig artikkel' };
  }

  try {
    const post = await getPublishedBlogPostBySlug(id);
    if (!post) {
      return { ok: false, status: 404, error: 'Artikkelen finnes ikke eller er ikke publisert' };
    }

    const updates = await listVisibleBlogPostUpdatesForSlug(id).catch(() => []);
    const displayUpdatedAt = latestBlogPostUpdateTimestamp(updates, post.updated_at);

    const publishedLabel = formatBlogDate(post.published_at);
    const updatedLabel =
      displayUpdatedAt && displayUpdatedAt !== post.published_at
        ? formatBlogDate(displayUpdatedAt)
        : null;

    const updatesMarkdown =
      updates.length > 0 ? `${composeBlogPostUpdatesMarkdown(updates)}\n\n` : '';

    const model: BloggArticlePdfModel = {
      title: post.title,
      categoryName: post.category_name,
      publishedLabel,
      updatedLabel,
      authorLabel: post.author_label,
      bodyMarkdown: `${updatesMarkdown}${post.body_md}`,
      sources: mapPayloadSourcesToPublic(post.sources),
      sourceUrl: absoluteUrl(blogPostPath(post.slug)),
      generatedDateLabel: formatLongDate(new Date()),
    };

    return {
      ok: true,
      model,
      html: renderBloggArticlePdfHtml(model),
      fingerprint: bloggArticleFingerprint(model),
      filename: `blogg-${post.slug}-folkets-meninger.pdf`,
    };
  } catch (error) {
    if (error instanceof CmsFetchError) {
      return { ok: false, status: 503, error: 'Bloggen er midlertidig utilgjengelig' };
    }
    throw error;
  }
}