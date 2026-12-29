import type { SakVotering } from '@/lib/alignment/types';
import type { StortingetSakDetail } from '@/lib/stortinget';
import type { StortingetHoring } from '@/lib/stortinget-horinger';
import { formatLongDate } from '@/lib/format/date';
import {
  findTrustedDocumentRefsInText,
  parseCanonicalDocumentRef,
  stripDocumentReferencesForNumberCheck,
} from '@/lib/blog/post-update-document-ref';
import { isoCalendarDateInOsloFromInstant } from '@/lib/blog/post-update-date';
import {
  corpusContainsExactNumericToken,
  corpusContainsExactToken,
  numbersMentionedForAuthorityCheck,
} from '@/lib/blog/post-update-text-match';
import { sakVoteringTimeMs } from '@/lib/stortinget-voteringer';
import { stripMarkdownForWordCount } from '@/lib/blog/validate-editorial-blog-draft';
import { trustedDocumentIdentifiersFromHearing, trustedDocumentIdentifiersFromSakDetail } from '@/lib/blog/post-update-public-identifiers';
import { buildVoteringVerificationSupplement } from '@/lib/blog/post-update-votering-corpus-supplement';

const NB_MONTHS =
  '(?:januar|februar|mars|april|mai|juni|juli|august|september|oktober|november|desember)';

const COMMON_TITLE_WORDS = new Set([
  'endringer',
  'behandling',
  'behandles',
  'innstilling',
  'stortinget',
  'regjeringen',
  'forslag',
  'forslaget',
  'saken',
  'vedtak',
  'komiteen',
  'komiteens',
  'melding',
  'proposisjon',
  'statsbudsjettet',
  'budsjett',
  'norge',
  'norsk',
  'norske',
  'eller',
  'andre',
  'om',
  'fra',
  'med',
  'til',
  'for',
  'det',
  'den',
  'som',
  'skal',
  'også',
  'blir',
  'vare',
  'være',
]);

export function extractDistinctiveTitleWords(title: string): string[] {
  const words: string[] = [];
  for (const word of title.split(/\s+/)) {
    const cleaned = word.replace(/[^\p{L}\p{N}]/gu, '').trim();
    if (cleaned.length < 4) continue;
    const lower = cleaned.toLowerCase();
    if (COMMON_TITLE_WORDS.has(lower)) continue;
    words.push(lower);
  }
  return [...new Set(words)];
}

function bodyContainsTitleWord(bodyLower: string, word: string): boolean {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?:[^\\p{L}\\p{N}]|$)`, 'iu').test(bodyLower)) {
    return true;
  }
  if (word.length >= 6) {
    const stem = escaped.slice(0, 6);
    return new RegExp(`(?:^|[^\\p{L}\\p{N}])${stem}[\\p{L}]{0,8}(?:[^\\p{L}\\p{N}]|$)`, 'iu').test(
      bodyLower,
    );
  }
  return false;
}

function bodyMatchesDistinctiveTitle(bodyMarkdown: string, titleWords: string[]): boolean {
  if (titleWords.length === 0) return false;
  const bodyLower = stripMarkdownForWordCount(bodyMarkdown).toLowerCase();
  let hits = 0;
  for (const word of titleWords) {
    if (bodyContainsTitleWord(bodyLower, word)) hits += 1;
  }
  if (hits >= 2) return true;
  if (titleWords.length >= 3) {
    const phrase = titleWords.slice(0, 3).join(' ');
    if (phrase.length >= 14 && bodyLower.includes(phrase)) return true;
  }
  return false;
}

function plainTextForNumberExtraction(text: string): string {
  return stripDocumentReferencesForNumberCheck(
    stripMarkdownForWordCount(text)
      .replace(/\b20\d{2}-\d{2}-\d{2}\b/g, ' ')
      .replace(new RegExp(`\\b\\d{1,2}\\.\\s*${NB_MONTHS}\\s+(?:19|20)\\d{2}\\b`, 'gi'), ' ')
      .replace(new RegExp(`\\b\\d{1,2}\\.\\s*${NB_MONTHS}\\b`, 'gi'), ' '),
  );
}

function numbersMentionedInText(text: string): string[] {
  return numbersMentionedForAuthorityCheck(plainTextForNumberExtraction(text));
}

export function buildFullVoteringVerifyEvidenceCorpus(args: {
  sakId: string;
  selected: SakVotering;
  allOnSak: SakVotering[];
  sakDetail: StortingetSakDetail;
}): string {
  const selected = buildVoteringAuthoritativeCorpus({ sakId: args.sakId, votering: args.selected });
  const sameDay = buildSameDayVoteringAuthorityCorpus({
    sakId: args.sakId,
    selected: args.selected,
    allOnSak: args.allOnSak,
  });
  const decision = buildSakOfficialDecisionCorpus(args.sakDetail);
  const sakMeta = [
    args.sakDetail.henvisning ?? '',
    args.sakDetail.korttittel ?? '',
    args.sakDetail.tittel ?? '',
  ]
    .filter(Boolean)
    .join('\n');
  const supplement = buildVoteringVerificationSupplement({
    voteringCorpusTexts: [selected, sameDay, decision, sakMeta],
    sakDetail: args.sakDetail,
  });
  return [selected, sameDay, decision, sakMeta, supplement].filter(Boolean).join('\n\n');
}

export function buildSameDayVoteringAuthorityCorpus(args: {
  sakId: string;
  selected: SakVotering;
  allOnSak: SakVotering[];
}): string {
  const selectedMs = sakVoteringTimeMs(args.selected);
  const selectedIso = selectedMs ? new Date(selectedMs).toISOString() : null;
  const selectedDay = isoCalendarDateInOsloFromInstant(selectedIso);
  if (!selectedDay) return '';
  const parts: string[] = [];
  for (const votering of args.allOnSak) {
    const ms = sakVoteringTimeMs(votering);
    const iso = ms ? new Date(ms).toISOString() : null;
    const day = isoCalendarDateInOsloFromInstant(iso);
    if (day !== selectedDay) continue;
    parts.push(buildVoteringAuthoritativeCorpus({ sakId: args.sakId, votering }));
  }
  return parts.join('\n---\n');
}

export function buildVoteringAuthoritativeCorpus(args: {
  sakId: string;
  votering: SakVotering;
}): string {
  const { sakId, votering } = args;
  const ms = sakVoteringTimeMs(votering);
  const iso = ms ? new Date(ms).toISOString() : '';
  return [
    `sak_id: ${sakId}`,
    `votering_id: ${votering.votering_id}`,
    `votering_tema: ${votering.votering_tema ?? ''}`,
    `antall_for: ${votering.antall_for ?? 0}`,
    `antall_mot: ${votering.antall_mot ?? 0}`,
    `vedtatt: ${votering.vedtatt === true}`,
    `votering_tid: ${iso}`,
    votering.votering_resultat_type_tekst ?? '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildHoringAuthoritativeCorpus(hearing: StortingetHoring): string {
  const sakLines = (hearing.horing_sak_info_liste ?? []).map((row) =>
    [
      row.sak_id != null ? `sak_id: ${row.sak_id}` : '',
      row.sak_henvisning ?? '',
      row.sak_tittel ?? '',
    ]
      .filter(Boolean)
      .join(' '),
  );
  return [
    `horing_id: ${hearing.id}`,
    `horing_status: ${hearing.horing_status ?? ''}`,
    hearing.status_info_tekst ?? '',
    hearing.innspillsfrist ?? '',
    hearing.start_dato ?? '',
    ...sakLines,
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildSakAuthoritativeCorpus(detail: StortingetSakDetail): string {
  return [
    `sak_id: ${detail.id}`,
    detail.henvisning ?? '',
    detail.korttittel ?? '',
    detail.tittel ?? '',
    detail.sist_oppdatert_dato ?? '',
    detail.innstillingstekst ?? '',
    detail.kortvedtak ?? '',
    detail.vedtakstekst ?? '',
  ]
    .filter(Boolean)
    .join('\n');
}

/** Offisielt vedtakstekst fra Stortinget — brukes kun server-side til tallkontroll ved votering. */
export function buildSakOfficialDecisionCorpus(detail: StortingetSakDetail): string {
  return [detail.kortvedtak ?? '', detail.vedtakstekst ?? ''].filter(Boolean).join('\n\n');
}

export type AuthorityAnchor = {
  token: string;
  /** Internal Stortinget IDs stay out of public body text. */
  requireInPublicText: boolean;
};

export type PublicEventSubjectHints = {
  documentRefs: string[];
  titleTokens: string[];
};

export function publicSubjectHintsFromSakDetail(
  detail: StortingetSakDetail | null,
): PublicEventSubjectHints {
  const documentRefs = trustedDocumentIdentifiersFromSakDetail(detail);
  const titleTokens: string[] = [];
  const title = `${detail?.korttittel ?? ''} ${detail?.tittel ?? ''}`.trim();
  titleTokens.push(...extractDistinctiveTitleWords(title).slice(0, 8));
  return { documentRefs, titleTokens: [...new Set(titleTokens)] };
}

export function publicSubjectHintsFromHearing(hearing: StortingetHoring): PublicEventSubjectHints {
  const documentRefs = trustedDocumentIdentifiersFromHearing(hearing);
  const titleTokens: string[] = [];
  for (const sak of hearing.horing_sak_info_liste ?? []) {
    const title = sak.sak_tittel?.trim() ?? '';
    titleTokens.push(...extractDistinctiveTitleWords(title).slice(0, 8));
  }
  return { documentRefs, titleTokens: [...new Set(titleTokens)] };
}

export function validatePublicEventSubjectInBody(args: {
  bodyMarkdown: string;
  hints: PublicEventSubjectHints;
}): { ok: true } | { ok: false; reason: string } {
  const { bodyMarkdown, hints } = args;
  if (hints.documentRefs.length > 0) {
    const matched = findTrustedDocumentRefsInText(bodyMarkdown, hints.documentRefs);
    if (matched.length > 0) return { ok: true };
  }
  if (bodyMatchesDistinctiveTitle(bodyMarkdown, hints.titleTokens)) {
    return { ok: true };
  }
  return {
    ok: false,
    reason:
      'Teksten må inneholde dokumentreferanse (Prop./Innst./Dokument 8) eller minst to tydelige ord fra sakstittelen — ikke bare interne ID-er eller generelle ord.',
  };
}

export function validatePublishedTextAgainstAuthority(args: {
  bodyMarkdown: string;
  userSourceCorpus: string;
  authoritativeCorpus: string;
  /** Server-hentet kortvedtak/vedtakstekst for samme sak (tallkontroll; ignorerer klient-corpus). */
  sakOfficialDecisionCorpus?: string;
  /** Andre voteringer samme kalenderdag (Europe/Oslo) — tema og stemmetal for tallkontroll. */
  sameDayVoteringCorpus?: string;
  anchors: AuthorityAnchor[];
  publicSubject?: PublicEventSubjectHints;
}): { ok: true } | { ok: false; reason: string } {
  const { bodyMarkdown, userSourceCorpus, authoritativeCorpus, anchors } = args;
  const decisionCorpus = args.sakOfficialDecisionCorpus?.trim() ?? '';
  const sameDayCorpus = args.sameDayVoteringCorpus?.trim() ?? '';
  const numberAuthorityCorpus = [authoritativeCorpus, sameDayCorpus, decisionCorpus]
    .filter(Boolean)
    .join('\n');
  const userCorpus = userSourceCorpus.trim();
  if (!userCorpus) {
    return { ok: false, reason: 'Mangler source_corpus.' };
  }

  for (const anchor of anchors) {
    const token = anchor.token.trim();
    if (!token) continue;
    const isDocRef = parseCanonicalDocumentRef(token) != null;
    if (isDocRef) {
      if (findTrustedDocumentRefsInText(authoritativeCorpus, [token]).length === 0) {
        return {
          ok: false,
          reason: `Intern hendelsesdata mangler forventet nøkkel: ${token}`,
        };
      }
      if (findTrustedDocumentRefsInText(userCorpus, [token]).length === 0) {
        return {
          ok: false,
          reason: `source_corpus mangler nøkkel fra Stortinget: ${token}`,
        };
      }
      if (
        anchor.requireInPublicText &&
        findTrustedDocumentRefsInText(bodyMarkdown, [token]).length === 0
      ) {
        return {
          ok: false,
          reason: `Teksten mangler nøkkel fra verifisert hendelse: ${token}`,
        };
      }
      continue;
    }
    if (!corpusContainsExactToken(authoritativeCorpus, token)) {
      return {
        ok: false,
        reason: `Intern hendelsesdata mangler forventet nøkkel: ${token}`,
      };
    }
    if (!corpusContainsExactToken(userCorpus, token)) {
      return {
        ok: false,
        reason: `source_corpus mangler nøkkel fra Stortinget: ${token}`,
      };
    }
    if (anchor.requireInPublicText && !corpusContainsExactToken(bodyMarkdown, token)) {
      return {
        ok: false,
        reason: `Teksten mangler nøkkel fra verifisert hendelse: ${token}`,
      };
    }
  }

  if (args.publicSubject) {
    const subject = validatePublicEventSubjectInBody({
      bodyMarkdown,
      hints: args.publicSubject,
    });
    if (!subject.ok) return subject;
  }

  const forMatch = /antall_for:\s*(-?\d+)/i.exec(authoritativeCorpus);
  const motMatch = /antall_mot:\s*(-?\d+)/i.exec(authoritativeCorpus);
  if (forMatch && motMatch) {
    const forVotes = Number.parseInt(forMatch[1], 10);
    const motVotes = Number.parseInt(motMatch[1], 10);
    if (forVotes > 0 && !corpusContainsExactToken(bodyMarkdown, forMatch[1])) {
      return {
        ok: false,
        reason: 'Stemmetal i teksten samsvarer ikke med verifisert votering.',
      };
    }
    if (motVotes > 0 && !corpusContainsExactToken(bodyMarkdown, motMatch[1])) {
      return {
        ok: false,
        reason: 'Stemmetal i teksten samsvarer ikke med verifisert votering.',
      };
    }
  }

  for (const number of numbersMentionedInText(bodyMarkdown)) {
    const inAuthority = corpusContainsExactNumericToken(numberAuthorityCorpus, number);
    const inUser = corpusContainsExactNumericToken(userCorpus, number);
    if (!inAuthority && !inUser) {
      return {
        ok: false,
        reason: `Tallet ${number} i teksten finnes ikke i verifisert kildemateriale.`,
      };
    }
    if (!inAuthority && inUser) {
      return {
        ok: false,
        reason: `Tallet ${number} i teksten samsvarer ikke med hendelsen fra Stortinget.`,
      };
    }
  }

  return { ok: true };
}

export function formatAuthorityDateNb(ms: number | null): string | null {
  if (ms == null || !Number.isFinite(ms)) return null;
  return formatLongDate(new Date(ms));
}