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
  isEventBeforePostPublication,
  isUpdateDateBeforePostPublication,
  isUpdateDateInFutureOslo,
  parseIsoCalendarDateParts,
  updateDateMatchesEventOslo,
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
  bothSidesCovered?: boolean | null;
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
    reasons.push('update_date kan ikke ligge før innlegget ble publisert.');
  } else if (
    isEventBeforePostPublication(
      input.eventOccurredAt ?? input.eventVerifyEvidence?.eventOccurredAt ?? null,
      input.postPublishedAt,
    )
  ) {
    reasons.push('Hendelsen ligger før innlegget ble publisert.');
  }

  if (input.eventVerifyEvidence) {
    const eventOslo = input.eventVerifyEvidence.eventDateOslo;
    if (!eventOslo) {
      reasons.push('Mangler verifisert hendelsesdato (Europe/Oslo).');
    } else if (input.updateDate.trim() !== eventOslo) {
      reasons.push(
        `update_date må være samme kalenderdag som hendelsen (${eventOslo} i Europe/Oslo).`,
      );
    } else if (
      input.eventOccurredAt &&
      !updateDateMatchesEventOslo(input.updateDate.trim(), input.eventOccurredAt)
    ) {
      reasons.push('update_date samsvarer ikke med hendelsestidspunktet fra kilden.');
    }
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

  if (textFlags.motiveWords.length > 0) {
    reasons.push(`Motivtilskrivning tillates ikke: ${textFlags.motiveWords.join(', ')}.`);
  }

  const needsCounterpartBalance =
    textFlags.votedAgainstWithoutCheck || input.voteVerification?.position === 'mot';
  if (needsCounterpartBalance) {
    const balanced =
      input.bothSidesCovered === true || counterpartMissing.length >= 12;
    if (!balanced) {
      reasons.push(
        'Stemme mot / motstand krever both_sides_covered: true eller missing_counterpart (min. 12 tegn).',
      );
    }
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

  const authority = input.eventVerifyEvidence?.authoritativeCorpus?.trim() ?? '';
  const guardCorpus = authority ? `${authority}\n\n${corpus}` : corpus;

  const guard = runSomeMotorEditorialGuard({
    postText: body,
    sourceCorpus: guardCorpus,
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