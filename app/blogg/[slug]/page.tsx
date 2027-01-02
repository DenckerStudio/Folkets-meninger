import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { BlogArgumentMap } from '@/components/blog/argument-map';
import { BlogArticleBody } from '@/components/blog/blog-article-body';
import { BlogPostSources } from '@/components/blog/blog-post-sources';
import { BlogAuthorBox } from '@/components/blog/blog-author-box';
import { BlogCtaBand } from '@/components/blog/blog-cta-band';
import { BlogPostGrid } from '@/components/blog/blog-post-grid';
import { BlogRelatedCards } from '@/components/blog/blog-related-cards';
import { BlogToc } from '@/components/blog/blog-toc';
import { JsonLd } from '@/components/blog/json-ld';
import { ShareButton } from '@/components/share/share-button';
import { PdfDownloadButton } from '@/components/pdf/pdf-download-button';
import { Badge } from '@/components/ui/badge';
import { blogArticleJsonLd, blogBreadcrumbJsonLd } from '@/lib/blog/json-ld';
import { formatBlogDate } from '@/lib/blog/format';
import { extractMarkdownHeadings } from '@/lib/blog/markdown-headings';
import {
  loadBlogRelatedHoringCards,
  loadBlogRelatedSakCards,
} from '@/lib/blog/related-context';
import { BlogCmsUnavailableShell } from '@/components/blog/blog-cms-unavailable-shell';
import { blogCmsOrUnavailable } from '@/lib/blog/cms-read-runtime';
import { CmsFetchError } from '@/lib/cms/cms-fetch-error';
import {
  getPublishedBlogPostBySlug,
  listPublishedBlogPostsPaginated,
} from '@/lib/blog/service';
import { blogCitationMapFromPostSources } from '@/lib/blog/public-post-sources';
import { BlogPostLiveUpdates } from '@/components/blog/blog-post-live-updates';
import { latestBlogPostUpdateTimestamp } from '@/lib/blog/post-update-display';
import { listVisibleBlogPostUpdatesForSlug } from '@/lib/blog/post-updates-read';
import { blogIndexPath, blogPostOgImagePath, blogPostPath } from '@/lib/blog/urls';
import { stripFixedSummaryOpening } from '@/lib/format/summary-opening';
import { absoluteUrl, buildPageMetadata, truncateDescription } from '@/lib/seo/metadata';
import { blogGenerateStaticParams } from '@/lib/blog/route-segment';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { NewsletterForm } from '@/components/newsletter-form';
import { BlogFormbricksPhase1 } from '@/components/formbricks/blog-formbricks-phase1';
import { ContentListenPlayer } from '@/components/audio/content-listen-player';
import { GlossaryPublicScope } from '@/components/glossary/glossary-public-scope';
import { GlossaryRichText } from '@/components/glossary/glossary-rich-text';
import { PartyInlineMarkProvider } from '@/components/saker/party-inline-mark-context';

export const revalidate = 3600;

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateStaticParams() {
  return blogGenerateStaticParams();
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  try {
    const post = await getPublishedBlogPostBySlug(slug);
    if (!post) {
      return buildPageMetadata({
        title: 'Artikkel ikke funnet',
        description: 'Denne bloggposten finnes ikke eller er ikke publisert.',
        canonicalPath: blogPostPath(slug),
        robots: { index: false, follow: false },
      });
    }

    return buildPageMetadata({
    title: post.seo_title || post.title,
    description: truncateDescription(
      stripFixedSummaryOpening(post.seo_description || post.excerpt || '') || post.title,
    ),
    canonicalPath: blogPostPath(post.slug),
    openGraphType: 'article',
    keywords: post.tags,
    images: [blogPostOgImagePath(post.slug)],
    });
  } catch (error) {
    if (error instanceof CmsFetchError) {
      return buildPageMetadata({
        title: 'Bloggen er midlertidig utilgjengelig',
        description: 'Vi klarte ikke å hente artikkelen fra redaksjonssystemet akkurat nå.',
        canonicalPath: blogPostPath(slug),
        robots: { index: false, follow: false },
      });
    }
    throw error;
  }
}

export default async function BlogPostPage({ params }: PageProps) {
  const { slug } = await params;
  const loaded = await blogCmsOrUnavailable(async () => {
    const post = await getPublishedBlogPostBySlug(slug);
    if (!post) return null;
    const [updates, saker, horinger, morePosts] = await Promise.all([
      listVisibleBlogPostUpdatesForSlug(slug).catch(() => []),
      loadBlogRelatedSakCards(post.related_sak_ids),
      loadBlogRelatedHoringCards(post.related_horing_ids),
      listPublishedBlogPostsPaginated({ page: 1, pageSize: 3 }),
    ]);
    return { post, updates, saker, horinger, morePosts };
  });

  if (loaded.unavailable) return <BlogCmsUnavailableShell />;
  if (!loaded.data) notFound();

  const { post, updates, saker, horinger, morePosts } = loaded.data;

  const displayUpdatedAt =
    latestBlogPostUpdateTimestamp(updates, post.updated_at) ?? post.updated_at;

  const headings = extractMarkdownHeadings(post.body_md);
  const citationSources = blogCitationMapFromPostSources(post.sources);
  const primarySak = post.related_sak_ids[0];
  const canonicalUrl = absoluteUrl(blogPostPath(post.slug));
  const hasRelated = saker.length > 0 || horinger.length > 0 || Boolean(primarySak);

  return (
    <GlossaryPublicScope>
    <div className="mx-auto w-full min-w-0 max-w-6xl">
      <JsonLd
        data={[
          blogArticleJsonLd({ ...post, updated_at: displayUpdatedAt }),
          blogBreadcrumbJsonLd(post),
        ]}
      />
      <article className="mx-auto max-w-7xl">
        <nav className="text-sm text-muted-foreground" data-landing-section aria-label="Brødsmulesti">
          <Link href={blogIndexPath()} className="hover:text-brand-accent">Blogg</Link>
          {post.category_slug && post.category_name ? (
            <>
              <span className="mx-2" aria-hidden>/</span>
              <Link
                href={`${routes.blogg}/tema/${encodeURIComponent(post.category_slug)}`}
                className="hover:text-brand-accent"
              >
                {post.category_name}
              </Link>
            </>
          ) : null}
          <span className="mx-2" aria-hidden>/</span>
          <span className="text-muted-foreground">{post.title}</span>
        </nav>

        <header className="mx-auto mt-6 max-w-3xl" data-landing-section>
          <div className="flex flex-wrap gap-2">
            {post.category_name ? (
              <Badge variant="secondary" className="bg-muted text-brand">{post.category_name}</Badge>
            ) : null}
            {post.tags.slice(0, 3).map((tag) => (
              <Badge key={tag} variant="outline" className="border-border">{tag}</Badge>
            ))}
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            {post.title}
          </h1>
          {post.excerpt ? (
            <p className="mt-5 text-xl leading-relaxed text-muted-foreground">
              <GlossaryRichText text={post.excerpt} />
            </p>
          ) : null}
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <ContentListenPlayer
              kind="blogg"
              id={post.slug}
              label="Lytt til artikkelen"
            />
            <PdfDownloadButton href={`/api/pdf/blogg/${encodeURIComponent(post.slug)}`} />
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            {post.author_label} · Publisert {formatBlogDate(post.published_at)}
            {displayUpdatedAt && displayUpdatedAt !== post.published_at
              ? ` · Oppdatert ${formatBlogDate(displayUpdatedAt)}`
              : ''}
            {' · '}
            {post.reading_time_minutes} min
          </p>
        </header>

        <div className={cn("mt-10 grid gap-8", hasRelated ? "xl:grid-cols-[minmax(0,1fr)_16rem]" : "mx-auto max-w-3xl")}>
          <aside className={cn("min-w-0 space-y-4", hasRelated && "xl:col-span-2")} data-landing-section>
            <BlogToc headings={headings} />
            <ShareButton
              url={canonicalUrl}
              title={post.title}
              label="Del"
              ariaLabel="Del artikkelen"
              dialogTitle="Del artikkelen"
              className="hidden lg:flex"
            />
          </aside>

          <div className="min-w-0 space-y-8" data-landing-section>
            {post.argument_map ? <BlogArgumentMap snapshot={post.argument_map} /> : null}
            <PartyInlineMarkProvider>
              <BlogPostLiveUpdates
                updates={updates}
                className="prose-lg"
                citationSources={citationSources}
              />
              <BlogArticleBody
                markdown={post.body_md}
                className="prose-lg"
                citationSources={citationSources}
              />
            </PartyInlineMarkProvider>
            <BlogPostSources sources={post.sources} />
            <ShareButton
              url={canonicalUrl}
              title={post.title}
              label="Del"
              ariaLabel="Del artikkelen"
              dialogTitle="Del artikkelen"
              className="lg:hidden"
            />
            <BlogAuthorBox post={post} />
            <BlogFormbricksPhase1 slug={post.slug} />
          </div>

          {hasRelated ? <aside className="min-w-0 space-y-6 xl:self-start" data-landing-section>
            <BlogRelatedCards saker={saker} horinger={horinger} />
            {primarySak ? (
              <div className="rounded-2xl border border-border bg-card p-5 text-foreground shadow-sm">
                <h2 className="text-lg font-semibold">Si din mening</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Stem anonymt på saken i appen. Offentlige tall er samlet statistikk uten navn.
                </p>
                <Link
                  href={routes.sak(primarySak)}
                  className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  Åpne saken
                </Link>
              </div>
            ) : null}
          </aside> : null}
        </div>

        <section className="mt-16 border-t border-border pt-12" data-landing-section>
          <h2 className="text-2xl font-bold text-foreground">Flere innlegg</h2>
          <div className="mt-6">
            <BlogPostGrid
              posts={morePosts.posts.filter((item) => item.slug !== post.slug).slice(0, 3)}
            />
          </div>
        </section>

        <div className="mt-12 max-w-xl" data-landing-section>
          <NewsletterForm variant="inline" trackingSource="blogg_article" />
        </div>

        <div className="mt-12" data-landing-section>
          <BlogCtaBand />
        </div>
      </article>
    </div>
    </GlossaryPublicScope>
  );
}
