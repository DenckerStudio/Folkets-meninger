import { BlogArticleBody } from '@/components/blog/blog-article-body';
import { composeBlogPostUpdatesMarkdown, type BlogPostUpdatePublic } from '@/lib/blog/post-update-display';
import type { ChatSourceLink } from '@/lib/chat/source-links';

type Props = {
  updates: BlogPostUpdatePublic[];
  citationSources?: ReadonlyMap<number, ChatSourceLink>;
  className?: string;
};

export function BlogPostLiveUpdates({ updates, citationSources, className }: Props) {
  if (updates.length === 0) return null;
  const markdown = composeBlogPostUpdatesMarkdown(updates);
  return (
    <BlogArticleBody
      markdown={markdown}
      className={className}
      citationSources={citationSources}
    />
  );
}