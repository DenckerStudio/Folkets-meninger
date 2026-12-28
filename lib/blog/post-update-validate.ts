import { scanWithVoteAgainstContext } from '@/lib/admin/ord-vs-handling/text-guard';
import { runSomeMotorEditorialGuard } from '@/lib/admin/publishing-studio/some-motor/editorial-guard';
import { SOME_MOTOR_POLITICIAN_SURNAME_SET } from '@/lib/admin/publishing-studio/some-motor/politician-surnames';
import {
  isValidEditorialSourceUrl,
  parseValidatedEditorialBlogDraftSources,
  stripMarkdownForWordCount,
} from '@/lib/blog/validate-editorial-blog-draft';
import type { BlogDraftCmsSource } from '@/lib/blog/blog-draft-sources';
import { BLOG_FACT_RECEIPT_MAX_CHARS } from '@/lib/blog/fact-receipt';
import {
  BLOG_POST_UPDATE_MIN_WORDS,
  BLOG_POST_UPDATE_SOURCE_CORPUS_MAX_CHARS,
} from '@/lib/blog/post-update-constants';
import {
  isUpdateDateBeforeEventOccurrence,
  isUpdateDateBeforePostPublication,
  isUpdateDateInFutureOslo,
  parseIsoCalendarDateParts,
} from '@/lib/blog/post-update-date';
import type { PostUpdateEventVerifyEvidence } from '@/lib/blog/post-update-event-verify';
import {
  corpusContainsExactToken,
  extractNorwegianDatesFromText,
} from '@/lib/blog/post-update-text-match';
import { canonicalSourceUrl } from '@/lib/sources/normalize';
import type { PostUpdateEventReference } from '@/lib/blog/post-update-event-reference';

const MARKDOWN_LINK_URL_RE = /\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/gi;
const BARE_URL_RE = /(?<![([])(https?:\/\/[^\s<>)]+)/gi;

export type BlogPostUpdateVoteVerification = {
  position: 'for' | 'mot' | 'blank';
  alternativeProposalChecked: boolean;
};

export type BlogPostUpdateValidationInput = {
  bodyMarkdown: string;
  updateDate: string;
  postPublishedAt: string | null;
  sources: BlogDraftCmsSource[];
  sourceCorpus: string;
  eventReference: PostUpdateEventReference;
  eventVerifyEvidence: PostUpdateEventVerifyEvidence | null;
  eventOccurredAt?: string | null;
  voteVerification?: BlogPostUpdateVoteVerification | null;
  missingCounterpart?: string | null;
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
  try {
    const canonical = canonicalSourceUrl(trimmed);
    return corpus.includes(trimmed) || corpus.includes(canonical);
  } catch {
    return corpus.includes(trimmed);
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

  if (!parseIsoCalendarDateParts(input.updateDate.trim())) {
    reasons.push('update_date må være en gyldig kalenderdato (ÅÅÅÅ-MM-DD).');
  } else if (isUpdateDateInFutureOslo(input.updateDate.trim())) {
    reasons.push('update_date kan ikke ligge i fremtiden (Europe/Oslo).');
  } else if (isUpdateDateBeforePostPublication(input.updateDate.trim(), input.postPublishedAt)) {
    reasons.push('Hendelsen kan ikke dateres før innlegget ble publisert.');
  } else if (
    isUpdateDateBeforeEventOccurrence(input.updateDate.trim(), input.eventOccurredAt ?? null)
  ) {
    reasons.push('update_date kan ikke ligge før hendelsen ifølge kilden eller Stortinget.');
  }

  const corpus = input.sourceCorpus.trim().slice(0, BLOG_POST_UPDATE_SOURCE_CORPUS_MAX_CHARS);
  if (!corpus) {
    reasons.push('Mangler source_corpus for faktabasert auto-publisering.');
  }

  if (!corpusContainsExactToken(corpus, input.updateDate.trim())) {
    reasons.push('update_date må kunne verifiseres i kildeteksten.');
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

  if (
    input.eventReference.provider === 'external' &&
    !corpusContainsUrl(corpus, input.eventReference.primary_source_url)
  ) {
    reasons.push('primary_source_url må finnes i source_corpus.');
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

  if (!input.eventVerifyEvidence) {
    reasons.push('Mangler uavhengig hendelsesverifisering.');
  }

  for (const nbDate of extractNorwegianDatesFromText(body)) {
    if (!corpus.includes(nbDate)) {
      reasons.push(`Datoen «${nbDate}» i teksten finnes ikke i kildeteksten.`);
    }
  }

  const counterpartMissing = input.missingCounterpart?.trim() ?? '';
  const textFlags = scanWithVoteAgainstContext(
    [body],
    input.voteVerification?.position ?? '',
    input.voteVerification?.alternativeProposalChecked === true,
  );
  if (textFlags.votedAgainstWithoutCheck) {
    reasons.push(
      'Teksten beskriver stemme mot uten verifisert alternativt forslag — sett vote_verification.alternative_proposal_checked.',
    );
  }
  if (textFlags.relativeTime.length > 0) {
    reasons.push(`Fjern relative tidsord: ${textFlags.relativeTime.join(', ')}.`);
  }

  const needsCounterpartNote =
    /\bmot\b/i.test(body) ||
    input.voteVerification?.position === 'mot' ||
    textFlags.motiveWords.length > 0;
  if (needsCounterpartNote && counterpartMissing.length < 12) {
    reasons.push(
      'Når oppdateringen omtaler motstand/mot-parti, må missing_counterpart forklare fraværet av motpartens syn (min. 12 tegn).',
    );
  }

  if (
    input.eventReference.provider === 'stortinget' &&
    input.eventReference.kind === 'votering' &&
    !input.voteVerification
  ) {
    reasons.push('Votering krever vote_verification (posisjon + alternativt forslag).');
  }

  if (!corpus) {
    if (reasons.length > 0) return { ok: false, reasons };
    return { ok: false, reasons: ['Kan ikke kjøre fakta­sjekk uten kildetekst.'] };
  }

  const guard = runSomeMotorEditorialGuard({
    postText: body,
    sourceCorpus: corpus,
    politicianSurnameSet: SOME_MOTOR_POLITICIAN_SURNAME_SET,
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
    verifiedDates: [...new Set([...isoDates, ...extractNorwegianDatesFromText(body)])],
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

export function truncateFactReceiptForCms(json: string): string {
  if (json.length <= BLOG_FACT_RECEIPT_MAX_CHARS) return json;
  return `${json.slice(0, BLOG_FACT_RECEIPT_MAX_CHARS - 1)}…`;
}