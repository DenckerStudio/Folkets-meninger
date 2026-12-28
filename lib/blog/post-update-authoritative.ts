import type { SakVotering } from '@/lib/alignment/types';
import type { StortingetSakDetail } from '@/lib/stortinget';
import type { StortingetHoring } from '@/lib/stortinget-horinger';
import { formatLongDate } from '@/lib/format/date';
import {
  findTrustedDocumentRefsInText,
  parseCanonicalDocumentRef,
} from '@/lib/blog/post-update-document-ref';
import { corpusContainsExactToken } from '@/lib/blog/post-update-text-match';
import { sakVoteringTimeMs } from '@/lib/stortinget-voteringer';
import { stripMarkdownForWordCount } from '@/lib/blog/validate-editorial-blog-draft';
import { trustedDocumentIdentifiersFromHearing, trustedDocumentIdentifiersFromSakDetail } from '@/lib/blog/post-update-public-identifiers';

const DOC_REF_STRIP =
  /\b(?:Prop\.|Innst\.|Meld\.\s*St\.|Dokument\s*8)\s*[\dA-Za-zÅÆØåæø./\-–(): ]+/giu;

const NB_MONTHS =
  '(?:januar|februar|mars|april|mai|juni|juli|august|september|oktober|november|desember)';

function numbersMentionedInText(text: string): string[] {
  const plain = stripMarkdownForWordCount(text)
    .replace(/\b20\d{2}-\d{2}-\d{2}\b/g, ' ')
    .replace(new RegExp(`\\b\\d{1,2}\\.\\s*${NB_MONTHS}\\s+(?:19|20)\\d{2}\\b`, 'gi'), ' ')
    .replace(new RegExp(`\\b\\d{1,2}\\.\\s*${NB_MONTHS}\\b`, 'gi'), ' ')
    .replace(DOC_REF_STRIP, ' ');
  return [...plain.matchAll(/\b\d+\b/g)]
    .map((m) => m[0])
    .filter((value) => !(value.length === 4 && value >= '1900' && value <= '2099'));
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
  for (const word of title.split(/\s+/)) {
    const cleaned = word.replace(/[^\p{L}\p{N}]/gu, '').trim();
    if (cleaned.length >= 5) titleTokens.push(cleaned.toLowerCase());
  }
  return { documentRefs, titleTokens: [...new Set(titleTokens)].slice(0, 5) };
}

export function publicSubjectHintsFromHearing(hearing: StortingetHoring): PublicEventSubjectHints {
  const documentRefs = trustedDocumentIdentifiersFromHearing(hearing);
  const titleTokens: string[] = [];
  for (const sak of hearing.horing_sak_info_liste ?? []) {
    const title = sak.sak_tittel?.trim() ?? '';
    for (const word of title.split(/\s+/)) {
      const cleaned = word.replace(/[^\p{L}\p{N}]/gu, '').trim();
      if (cleaned.length >= 5) titleTokens.push(cleaned.toLowerCase());
    }
  }
  return { documentRefs, titleTokens: [...new Set(titleTokens)].slice(0, 5) };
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
  const bodyLower = stripMarkdownForWordCount(bodyMarkdown).toLowerCase();
  for (const token of hints.titleTokens) {
    if (bodyLower.includes(token)) return { ok: true };
  }
  return {
    ok: false,
    reason:
      'Teksten må inneholde dokumentreferanse (Prop./Innst./Dokument 8) eller tydelig del av sakstittelen — ikke bare interne ID-er.',
  };
}

export function validatePublishedTextAgainstAuthority(args: {
  bodyMarkdown: string;
  userSourceCorpus: string;
  authoritativeCorpus: string;
  anchors: AuthorityAnchor[];
  publicSubject?: PublicEventSubjectHints;
}): { ok: true } | { ok: false; reason: string } {
  const { bodyMarkdown, userSourceCorpus, authoritativeCorpus, anchors } = args;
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
    const inAuthority = corpusContainsExactToken(authoritativeCorpus, number);
    const inUser = corpusContainsExactToken(userCorpus, number);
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