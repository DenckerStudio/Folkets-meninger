import { isPlaceholderBlogDraftTitle } from '@/lib/blog/validate-editorial-blog-draft';
import { normalizeBlogTitle } from '@/lib/blog/text-limits';
import { scanDebateSummaryTextField } from '@/lib/research/debate-summaries/content-guards';

const DEFAULT_DEBATE_TOPIC_TITLE = 'Debatten på nett';

export function resolveDebateDraftTopicTitle(args: {
  themeHint?: string | null;
  aiTitle?: string | null;
}): string {
  const candidates = [args.themeHint, args.aiTitle].filter(
    (value): value is string => typeof value === 'string' && value.trim().length > 0,
  );

  for (const raw of candidates) {
    const trimmed = raw.trim();
    if (scanDebateSummaryTextField('title', trimmed)) continue;
    if (isPlaceholderBlogDraftTitle(trimmed)) continue;
    return normalizeBlogTitle(trimmed);
  }

  return normalizeBlogTitle(DEFAULT_DEBATE_TOPIC_TITLE);
}

export function resolveDebateDraftLeadExcerpt(topicTitle: string): string {
  return topicTitle.trim();
}