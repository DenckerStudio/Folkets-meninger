import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import type { BlogPostSourcePublic } from '@/lib/blog/types';
import { cn } from '@/lib/utils';

type BlogPostSourcesProps = {
  sources: readonly BlogPostSourcePublic[];
};

export function BlogPostSources({ sources }: BlogPostSourcesProps) {
  if (sources.length === 0) return null;

  return (
    <section className="rounded-2xl border border-border bg-card p-6" aria-labelledby="blog-post-sources-heading">
      <h2 id="blog-post-sources-heading" className="text-xl font-bold text-foreground">
        Kilder
      </h2>
      <ol className="mt-4 list-decimal space-y-3 pl-5 text-muted-foreground">
        {sources.map((source) => (
          <li key={`${source.index}-${source.url}`} id={`blog-source-${source.index}`} value={source.index}>
            <span className="font-medium text-foreground">{source.title}</span>
            {' — '}
            <span>{source.publisher}</span>
            {source.publishedAt ? (
              <span className="text-muted-foreground"> · {source.publishedAt}</span>
            ) : null}
            <div className="mt-1">
              <a
                href={source.url}
                rel="noopener noreferrer"
                target="_blank"
                className={cn(
                  'block max-w-full break-all text-sm font-medium text-brand underline underline-offset-2 [overflow-wrap:anywhere] hover:text-brand-accent',
                  VURDER_FOCUS_RING,
                )}
              >
                {source.url}
              </a>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}