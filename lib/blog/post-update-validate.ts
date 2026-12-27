import { runSomeMotorEditorialGuard } from '@/lib/admin/publishing-studio/some-motor/editorial-guard';
import {
  isValidEditorialSourceUrl,
  parseValidatedEditorialBlogDraftSources,
  stripMarkdownForWordCount,
} from '@/lib/blog/validate-editorial-blog-draft';
import type { BlogDraftCmsSource } from '@/lib/blog/blog-draft-sources';
import { BLOG_POST_UPDATE_MIN_WORDS, BLOG_POST_UPDATE_SOURCE_CORPUS_MAX_CHARS } from '@/lib/blog/post-update-constants';
import { canonicalSourceUrl } from '@/lib/sources/normalize';
import type { PostUpdateMatchEvidence } from '@/lib/blog/post-update-event-match';

const MARKDOWN_LINK_URL_RE = /\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/gi;
const BARE_URL_RE = /(?<![([])(https?:\/\/[^\s<>)]+)/gi;

export type BlogPostUpdateValidationInput = {
  bodyMarkdown: string;
  updateDate: string;
  sources: BlogDraftCmsSource[];
  sourceCorpus: string;
  matchEvidence?: PostUpdateMatchEvidence | null;
};

export type BlogPostUpdateValidationResult =
  | {
      ok: true;
      verifiedNumbers: string[];
      verifiedDates: string[];
      sourceUrls: string[];
    }
  | { ok: false; reasons: string[] };

function extractUrlsFromMarkdown(markdown: string): string[] {
  const urls = new Set<string>();
  for (const match of markdown.matchAll(MARKDOWN_LINK_URL_RE)) {
    const url = match[1]?.trim();
    if (url) urls.add(url);
  }
  for (const match of markdown.matchAll(BARE_URL_RE)) {
    const url = match[0]?.trim().replace(/[).,;]+$/, '');
    if (url) urls.add(url);
  }
  return [...urls];
}

function corpusContainsUrl(corpus: string, url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (corpus.includes(trimmed)) return true;
  try {
    const canonical = canonicalSourceUrl(trimmed);
    return corpus.includes(canonical);
  } catch {
    return false;
  }
}

export function validateBlogPostUpdateForAutoPublish(
  input: BlogPostUpdateValidationInput,
): BlogPostUpdateValidationResult {
  const reasons: string[] = [];
  const body = input.bodyMarkdown.trim();
  if (!body) {
    return { ok: false, reasons: ['Tom oppdateringstekst'] };
  }

  const words = stripMarkdownForWordCount(body).split(/\s+/).filter(Boolean).length;
  if (words < BLOG_POST_UPDATE_MIN_WORDS) {
    reasons.push(`Oppdateringen er for kort (${words} ord, minst ${BLOG_POST_UPDATE_MIN_WORDS}).`);
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.updateDate.trim())) {
    reasons.push('updateDate må være eksakt ISO-dato (ÅÅÅÅ-MM-DD).');
  }

  const corpus = input.sourceCorpus.trim().slice(0, BLOG_POST_UPDATE_SOURCE_CORPUS_MAX_CHARS);
  if (!corpus) {
    reasons.push('Mangler source_corpus for faktabasert auto-publisering.');
  }

  if (input.sources.length === 0) {
    reasons.push('Minst én kilde med http(s)-lenke er påkrevd.');
  }

  for (const source of input.sources) {
    if (!isValidEditorialSourceUrl(source.url)) {
      reasons.push(`Ugyldig kildelenke: ${source.label}`);
    }
    if (corpus && !corpusContainsUrl(corpus, source.url)) {
      reasons.push(`Kildelenken finnes ikke i source_corpus: ${source.url}`);
    }
  }

  const markdownUrls = extractUrlsFromMarkdown(body);
  const allowed = new Set(input.sources.map((s) => canonicalSourceUrl(s.url).toLowerCase()));
  for (const url of markdownUrls) {
    if (!isValidEditorialSourceUrl(url)) {
      reasons.push(`Ugyldig lenke i teksten: ${url}`);
      continue;
    }
    const canonical = canonicalSourceUrl(url).toLowerCase();
    if (!allowed.has(canonical)) {
      reasons.push(`Lenke i teksten er ikke blant oppgitte kilder: ${url}`);
    }
  }

  if (!input.matchEvidence) {
    reasons.push('Mangler matchEvidence — hendelsen er ikke koblet til innlegget.');
  }

  if (!corpus) {
    if (reasons.length > 0) return { ok: false, reasons };
    return { ok: false, reasons: ['Kan ikke kjøre fakta­sjekk uten kildetekst.'] };
  }

  const guard = runSomeMotorEditorialGuard({
    postText: body,
    sourceCorpus: corpus,
  });
  if (!guard.ok) {
    reasons.push(...guard.reasons);
  }

  if (reasons.length > 0) {
    return { ok: false, reasons };
  }

  const isoDates = [...body.matchAll(/\b(19|20)\d{2}-\d{2}-\d{2}\b/g)].map((m) => m[0]);
  const numbers = [...body.matchAll(/\b\d[\d.,\s]*\d\b|\b\d+\b/g)].map((m) => m[0].trim());

  return {
    ok: true,
    verifiedNumbers: [...new Set(numbers)],
    verifiedDates: [...new Set(isoDates)],
    sourceUrls: input.sources.map((s) => s.url),
  };
}

export function parseBlogPostUpdateSources(
  raw: unknown,
):
  | { ok: true; sources: BlogDraftCmsSource[] }
  | { ok: false; error: string } {
  const parsed = parseValidatedEditorialBlogDraftSources(raw);
  if (!parsed.ok) {
    return { ok: false, error: 'Ugyldig sources-format (label + http(s)-url).' };
  }
  if (parsed.sources.length === 0) {
    return { ok: false, error: 'Minst én kilde er påkrevd.' };
  }
  return { ok: true, sources: parsed.sources };
}