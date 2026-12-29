import type { BlogPostPublic } from '@/lib/blog/types';
import { firstCompleteSentencesUpTo, isPublishingReadySomeBody } from '@/lib/admin/publishing-studio/some-motor/text-complete';

function stripMarkdownToPlain(markdown: string): string {
  let text = markdown;
  text = text.replace(/```[\s\S]*?```/g, ' ');
  text = text.replace(/`[^`]*`/g, ' ');
  text = text.replace(/^#{1,6}\s+.*$/gm, ' ');
  text = text.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ');
  text = text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
  text = text.replace(/[*_~]+/g, '');
  text = text.replace(/^>\s?/gm, '');
  text = text.replace(/^[-*+]\s+/gm, '');
  text = text.replace(/^\d+\.\s+/gm, '');
  text = text.replace(/\|/g, ' ');
  return text.replace(/\s+/g, ' ').trim();
}

const MAX_PLAIN_FROM_BODY_CHARS = 2_400;
const MIN_PLAIN_WORDS_FOR_BLOG_SOME = 25;

function normalizeComparable(text: string): string {
  return text.replace(/\s+/g, ' ').trim().toLowerCase();
}

export function plainExcerptFromBlogMarkdown(markdown: string, maxChars = MAX_PLAIN_FROM_BODY_CHARS): string {
  const plain = stripMarkdownToPlain(markdown);
  if (!plain) return '';
  const lead = firstCompleteSentencesUpTo(plain, maxChars);
  if (lead) return lead;
  return plain.length <= maxChars ? plain : plain.slice(0, maxChars).trim();
}

export function countPlainWords(text: string): number {
  const plain = text.replace(/\s+/g, ' ').trim();
  if (!plain) return 0;
  return plain.split(/\s+/).filter(Boolean).length;
}

const VAGUE_LES_MER_RE =
  /^.{0,200}(?:—|-)\s*les (?:mer|hele|saken|blogg(?:en)?)(?:\s+på)?\s+folkets meninger\.?$/i;

/** Offentlig innleggstekst uten tilstrekkelig politisk innhold. */
export function isVagueSomeBody(body: string, title?: string | null): boolean {
  const t = body.replace(/\s+/g, ' ').trim();
  if (!isPublishingReadySomeBody(t)) return true;
  if (VAGUE_LES_MER_RE.test(t)) return true;
  if (/^(les mer|les hele|les saken|se mer|hør (?:mer|om)|leste? blogg)/i.test(t)) return true;

  const normalizedTitle = title ? normalizeComparable(title) : '';
  if (normalizedTitle && normalizeComparable(t) === normalizedTitle) return true;
  if (
    normalizedTitle &&
    normalizeComparable(t) === normalizeComparable(`${title} — les mer på Folkets Meninger.`)
  ) {
    return true;
  }

  const hasSubstance =
    /\b(forslag|vedtak|innstilling|komité|representant|høring|frist|stemte|forby|endring|parti|regjering|statsbudsjett)\b/i.test(
      t,
    );
  if (!hasSubstance && t.length < 110) return true;
  if (!hasSubstance && /høring/i.test(t) && !/\b(frist|innspill|skriftlig)\b/i.test(t)) return true;

  return false;
}

export type BlogSomeBundleResult =
  | {
      ok: true;
      sourceCorpus: string;
      suggestedBody: string;
    }
  | { ok: false; reason: string };

function buildSuggestedBodyFromBlog(post: BlogPostPublic, plainFromBody: string): string {
  const candidates: string[] = [];
  if (plainFromBody) {
    candidates.push(firstCompleteSentencesUpTo(plainFromBody, 280));
    candidates.push(firstCompleteSentencesUpTo(plainFromBody, 220));
  }
  const excerpt = post.excerpt?.replace(/\s+/g, ' ').trim();
  if (excerpt && normalizeComparable(excerpt) !== normalizeComparable(post.title)) {
    candidates.push(excerpt);
  }
  for (const raw of candidates) {
    const text = raw.replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const lead = firstCompleteSentencesUpTo(text, 280);
    if (lead && !isVagueSomeBody(lead, post.title)) return lead;
  }
  return '';
}

export function buildBlogSomeBundle(post: BlogPostPublic): BlogSomeBundleResult {
  const title = post.title?.replace(/\s+/g, ' ').trim();
  if (!title) {
    return { ok: false, reason: 'Blogginnlegg mangler tittel.' };
  }

  const plainFromBody = plainExcerptFromBlogMarkdown(post.body_md ?? '');
  const plainWords = countPlainWords(plainFromBody);
  const excerpt = post.excerpt?.replace(/\s+/g, ' ').trim() ?? '';

  const parts = [`Bloggtittel: ${title}`];
  if (excerpt) parts.push(`Ingress: ${excerpt}`);
  if (plainFromBody) parts.push(`Artikkel (utdrag): ${plainFromBody}`);

  const totalFactualWords = plainWords + countPlainWords(excerpt);
  if (totalFactualWords < MIN_PLAIN_WORDS_FOR_BLOG_SOME) {
    return {
      ok: false,
      reason:
        'Blogginnlegget har for lite faktainnhold (kun tittel/ingress) — utkast utelatt.',
    };
  }

  const sourceCorpus = parts.join('\n');
  const suggestedBody = buildSuggestedBodyFromBlog(post, plainFromBody);
  if (!suggestedBody) {
    return {
      ok: false,
      reason: 'Kunne ikke lage et konkret innlegg fra bloggteksten — for vag formulering.',
    };
  }

  return { ok: true, sourceCorpus, suggestedBody };
}