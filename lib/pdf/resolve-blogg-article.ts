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

    const publishedLabel = formatBlogDate(post.published_at);
    const updatedLabel =
      post.updated_at && post.updated_at !== post.published_at
        ? formatBlogDate(post.updated_at)
        : null;

    const model: BloggArticlePdfModel = {
      title: post.title,
      categoryName: post.category_name,
      publishedLabel,
      updatedLabel,
      authorLabel: post.author_label,
      bodyMarkdown: post.body_md,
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