import Link from 'next/link';
import type { BlogPostPublic } from '@/lib/blog/types';
import { BLOG_AI_ASSISTED_AUTHOR_NOTE, stripModelNamesFromPublicDisplayText } from '@/lib/ai/public-display-text';
import { routes } from '@/lib/routes';

type BlogAuthorBoxProps = {
  post: BlogPostPublic;
};

export function BlogAuthorBox({ post }: BlogAuthorBoxProps) {
  const author = post.authors[0];
  const name = author?.name ?? post.author_label;

  return (
    <aside className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Forfatter</p>
      <h2 className="mt-2 text-lg font-semibold text-foreground">{name}</h2>
      {author?.bio ? (
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {stripModelNamesFromPublicDisplayText(author.bio)}
        </p>
      ) : null}
      {post.ai_assisted ? (
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{BLOG_AI_ASSISTED_AUTHOR_NOTE}</p>
      ) : null}
      <Link
        href={routes.blogg}
        className="mt-4 inline-flex text-sm font-semibold text-brand hover:text-brand-accent"
      >
        Alle innlegg →
      </Link>
    </aside>
  );
}
