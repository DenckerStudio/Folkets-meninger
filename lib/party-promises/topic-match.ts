export type PartyPromiseTopicMatchRow = {
  promise_text: string;
  summary: string | null;
  chapter: string | null;
  program_title: string;
  topic_tags: string[];
};

export function buildSakPartyPromiseTopicFilter(args: {
  title: string;
  tags: string[];
  category: string | null;
}): string | null {
  const normalizedTags = args.tags.map((t) => t.trim()).filter((t) => t.length >= 3);
  if (normalizedTags.length > 0) {
    return normalizedTags[0]!.slice(0, 80);
  }

  const category = args.category?.trim() ?? '';
  if (category.length >= 3) {
    return category.slice(0, 80);
  }

  const words = args.title
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter((w) => w.length >= 4);
  if (words.length >= 2) {
    return words.slice(0, 3).join(' ').slice(0, 80);
  }
  if (words.length === 1) {
    return words[0]!.slice(0, 80);
  }
  return null;
}

export function matchesPartyPromiseTopic(haystack: string, filter: string): boolean {
  return haystack.toLowerCase().includes(filter.toLowerCase());
}

export function filterPartyPromisesForSak<T extends PartyPromiseTopicMatchRow>(
  rows: T[],
  args: { topicFilter: string; tags: string[] },
): T[] {
  const tagSet = new Set(args.tags.map((t) => t.trim().toLowerCase()).filter(Boolean));
  return rows.filter((row) => {
    if (tagSet.size > 0) {
      const overlap = row.topic_tags.some((t) => tagSet.has(t.trim().toLowerCase()));
      if (overlap) return true;
    }
    const haystack = [
      row.promise_text,
      row.summary ?? '',
      row.chapter ?? '',
      row.program_title,
      row.topic_tags.join(' '),
    ].join(' ');
    return matchesPartyPromiseTopic(haystack, args.topicFilter);
  });
}