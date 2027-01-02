import { BlogCategoryChips } from '@/components/blog/blog-category-chips';
import { BlogCtaBand } from '@/components/blog/blog-cta-band';
import { BlogFeaturedHero } from '@/components/blog/blog-featured-hero';
import { BlogPaginationLinks } from '@/components/blog/blog-pagination-links';
import { BlogPostGrid } from '@/components/blog/blog-post-grid';
import { JsonLd } from '@/components/blog/json-ld';
import { blogIndexBreadcrumbJsonLd } from '@/lib/blog/json-ld';
import type { BlogCategory, BlogPostListItem, BlogPostPublic } from '@/lib/blog/types';
import { RssSubscribeButton } from '@/components/rss/rss-subscribe-button';
import { routes } from '@/lib/routes';

type BlogIndexViewProps = {
  title: string;
  intro: string;
  categories: BlogCategory[];
  activeCategorySlug?: string | null;
  featured: BlogPostPublic | null;
  posts: BlogPostListItem[];
  page: number;
  totalPages: number;
  paginationBasePath?: string;
};

export function BlogIndexView({
  title,
  intro,
  categories,
  activeCategorySlug,
  featured,
  posts,
  page,
  totalPages,
  paginationBasePath = routes.blogg,
}: BlogIndexViewProps) {
  const showFeatured = Boolean(featured && page === 1 && !activeCategorySlug);
  const gridPosts =
    featured && showFeatured
      ? posts.filter((post) => post.slug !== featured.slug)
      : posts;

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl">
      <JsonLd data={blogIndexBreadcrumbJsonLd()} />
      <header
        className="max-w-3xl"
        data-landing-section
        data-tour="blogg"
        data-tour-mobile="blogg"
      >
        <p className="text-sm font-medium text-muted-foreground">Blogg</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
        <p className="mt-2 text-base leading-relaxed text-muted-foreground">{intro}</p>
        <p className="mt-4 text-sm text-muted-foreground">
          <RssSubscribeButton defaultFeed="blogg" variant="default" label="Følg via RSS" />
        </p>
      </header>

      <div className="mt-6 space-y-6">
        <BlogCategoryChips categories={categories} activeSlug={activeCategorySlug} />
        {featured && showFeatured ? (
          <BlogFeaturedHero post={featured} />
        ) : null}

        {gridPosts.length === 0 && !showFeatured ? (
          <div
            className="rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center shadow-sm"
            data-landing-section
          >
            <p className="text-lg font-semibold text-foreground">Ingen artikler ennå</p>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
              Vi publiserer forklaringer her når de er godkjent i redaksjonen. Følg med via RSS under
              overskriften.
            </p>
          </div>
        ) : (
          <BlogPostGrid posts={gridPosts} />
        )}

        <BlogPaginationLinks currentPage={page} totalPages={totalPages} basePath={paginationBasePath} />
        <BlogCtaBand />
      </div>
    </div>
  );
}
