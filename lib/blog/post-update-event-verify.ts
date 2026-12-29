import { canonicalSourceUrl } from '@/lib/sources/normalize';
import { getSakDetailForVerification, type StortingetSakDetail } from '@/lib/stortinget';
import {
  fetchStortingetHoringByIdForVerification,
  getHoringInnspillDeadline,
  getHoringStartDate,
  type StortingetHoring,
} from '@/lib/stortinget-horinger';
import {
  fetchSakVoteringerForVerification,
  sakVoteringTimeMs,
  type StortingetVoteringFetchResult,
} from '@/lib/stortinget-voteringer';
import { parseStortingetDotNetDateToISO } from '@/lib/stortinget-utils';
import {
  buildHoringAuthoritativeCorpus,
  buildSakAuthoritativeCorpus,
  buildSakOfficialDecisionCorpus,
  buildFullVoteringVerifyEvidenceCorpus,
  buildSameDayVoteringAuthorityCorpus,
  buildVoteringAuthoritativeCorpus,
  publicSubjectHintsFromHearing,
  publicSubjectHintsFromSakDetail,
  validatePublishedTextAgainstAuthority,
  type AuthorityAnchor,
  type PublicEventSubjectHints,
} from '@/lib/blog/post-update-authoritative';
import { evaluateExternalArticleLinking } from '@/lib/blog/post-update-external-verify';
import {
  extractArticleDateIsoFromHtml,
  parseExternalArticleHtml,
} from '@/lib/blog/post-update-html-article';
import {
  resolveStortingetLinksFromHrefs,
  type ResolvePrpHrefToSakId,
} from '@/lib/blog/post-update-stortinget-links';
import type { PostUpdateLinkContext } from '@/lib/blog/post-update-link-context';
import type { PostUpdateEventReference } from '@/lib/blog/post-update-event-reference';
import {
  collectDocumentRefVerificationSessionIds,
  loadDocumentRefSakIndexForVerification,
  type DocumentRefSakIndex,
  type FetchSakerForSessionVerification,
} from '@/lib/blog/post-update-document-ref-uniqueness';
import { trustedDocumentIdentifiersForPost } from '@/lib/blog/post-update-public-identifiers';
import { latestPastSaksgangEventDate } from '@/lib/sak/saksgang-steps';
import { isoCalendarDateInOsloFromInstant } from '@/lib/blog/post-update-date';
import { safeFetchHttpsText } from '@/lib/blog/post-update-safe-fetch';
import { corpusContainsExactToken } from '@/lib/blog/post-update-text-match';

export type PostUpdateEventVerifyEvidence = {
  provider: string;
  kind: string;
  matched: Record<string, string>;
  notes: string[];
  eventOccurredAt?: string | null;
  eventDateOslo?: string | null;
  authoritativeCorpus?: string;
};

export type PostUpdateEventVerifyResult =
  | { ok: true; evidence: PostUpdateEventVerifyEvidence }
  | { ok: false; certainty: 'mismatch' | 'uncertain'; reason: string };

function sourceUrlSet(urls: string[]): Set<string> {
  const set = new Set<string>();
  for (const raw of urls) {
    try {
      set.add(canonicalSourceUrl(raw.trim()).toLowerCase());
    } catch {
      /* ignore */
    }
  }
  return set;
}

function isoFromMs(ms: number | null): string | null {
  if (ms == null || !Number.isFinite(ms)) return null;
  return new Date(ms).toISOString();
}

function hearingEventMs(hearing: StortingetHoring): number | null {
  const start = getHoringStartDate(hearing);
  if (start) return start.getTime();
  const deadline = getHoringInnspillDeadline(hearing);
  return deadline?.getTime() ?? null;
}

function sakChangeEventMs(detail: StortingetSakDetail): number | null {
  const fromSaksgang = latestPastSaksgangEventDate(detail.saksgang?.saksgang_steg_liste);
  if (fromSaksgang) return fromSaksgang.getTime();
  const raw = detail.sist_oppdatert_dato;
  if (!raw?.trim()) return null;
  const iso = parseStortingetDotNetDateToISO(raw);
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

function upstreamUncertain(context: string, error?: string): PostUpdateEventVerifyResult {
  return {
    ok: false,
    certainty: 'uncertain',
    reason: `Kunne ikke hente ${context} fra Stortinget${error ? ` (${error})` : ''}.`,
  };
}

function validateAgainstAuthority(args: {
  bodyMarkdown: string;
  userSourceCorpus: string;
  authoritativeCorpus: string;
  sakOfficialDecisionCorpus?: string;
  sameDayVoteringCorpus?: string;
  anchors: AuthorityAnchor[];
  publicSubject?: PublicEventSubjectHints;
}): PostUpdateEventVerifyResult | null {
  const aligned = validatePublishedTextAgainstAuthority(args);
  if (!aligned.ok) {
    return { ok: false, certainty: 'mismatch', reason: aligned.reason };
  }
  return null;
}

export type PostUpdateVerifyDeps = {
  fetchVoteringer?: typeof fetchSakVoteringerForVerification;
  fetchHoring?: typeof fetchStortingetHoringByIdForVerification;
  fetchSak?: typeof getSakDetailForVerification;
  fetchHoringById?: typeof fetchStortingetHoringByIdForVerification;
  fetchExternal?: typeof safeFetchHttpsText;
  resolvePrpHref?: ResolvePrpHrefToSakId;
  documentRefSakIndex?: DocumentRefSakIndex;
  loadDocumentRefSakIndex?: () => Promise<DocumentRefSakIndex>;
  fetchSakerForSession?: FetchSakerForSessionVerification;
};

export async function verifyPostUpdateEventReference(args: {
  reference: PostUpdateEventReference;
  post: PostUpdateLinkContext;
  sourceCorpus: string;
  sourceUrls: string[];
  bodyMarkdown: string;
  deps?: PostUpdateVerifyDeps;
}): Promise<PostUpdateEventVerifyResult> {
  const { reference, post, bodyMarkdown, deps = {} } = args;
  const fetchVoteringer = deps.fetchVoteringer ?? fetchSakVoteringerForVerification;
  const fetchHoring = deps.fetchHoring ?? fetchStortingetHoringByIdForVerification;
  const fetchSak = deps.fetchSak ?? getSakDetailForVerification;
  const fetchHoringById = deps.fetchHoringById ?? fetchStortingetHoringByIdForVerification;
  const fetchExternal = deps.fetchExternal ?? safeFetchHttpsText;
  const corpus = args.sourceCorpus.trim();
  if (!corpus) {
    return { ok: false, certainty: 'uncertain', reason: 'Mangler kildetekst for hendelsesverifisering.' };
  }

  if (reference.provider === 'stortinget') {
    if (reference.kind === 'votering') {
      const sakId = reference.sak_id?.trim() ?? '';
      const voteringId = reference.votering_id?.trim() ?? '';
      if (!sakId || !voteringId) {
        return {
          ok: false,
          certainty: 'uncertain',
          reason: 'votering krever sak_id og votering_id i event_reference.',
        };
      }
      if (!post.relatedSakIds.includes(sakId)) {
        return {
          ok: false,
          certainty: 'mismatch',
          reason: 'Voteringens sak finnes ikke på innlegget.',
        };
      }
      const fetched: StortingetVoteringFetchResult = await fetchVoteringer(sakId);
      if (!fetched.ok) {
        return fetched.kind === 'not_found'
          ? { ok: false, certainty: 'mismatch', reason: 'Fant ingen voteringer for sak hos Stortinget.' }
          : upstreamUncertain('voteringer', fetched.error);
      }
      const numericId = Number.parseInt(voteringId, 10);
      const row = fetched.data.find((entry) => entry.votering_id === numericId);
      if (!row) {
        return {
          ok: false,
          certainty: 'mismatch',
          reason: 'Fant ikke voteringen hos Stortinget for denne saken.',
        };
      }
      const sakDetail = await fetchSak(sakId);
      if (!sakDetail) {
        return upstreamUncertain('sak');
      }
      if (String(sakDetail.id) !== sakId) {
        return {
          ok: false,
          certainty: 'mismatch',
          reason: 'Saken fra Stortinget samsvarer ikke med event_reference.sak_id.',
        };
      }
      const authoritativeCorpus = buildVoteringAuthoritativeCorpus({ sakId, votering: row });
      const sameDayVoteringCorpus = buildSameDayVoteringAuthorityCorpus({
        sakId,
        selected: row,
        allOnSak: fetched.data,
      });
      const sakOfficialDecisionCorpus = buildSakOfficialDecisionCorpus(sakDetail);
      const textCheck = validateAgainstAuthority({
        bodyMarkdown,
        userSourceCorpus: corpus,
        authoritativeCorpus,
        sakOfficialDecisionCorpus,
        sameDayVoteringCorpus,
        anchors: [
          { token: sakId, requireInPublicText: false },
          { token: voteringId, requireInPublicText: false },
        ],
        publicSubject: publicSubjectHintsFromSakDetail(sakDetail),
      });
      if (textCheck) return textCheck;

      const eventMs = sakVoteringTimeMs(row);
      if (eventMs == null) {
        return {
          ok: false,
          certainty: 'uncertain',
          reason: 'Voteringen mangler dato hos Stortinget.',
        };
      }
      const eventOccurredAt = isoFromMs(eventMs);
      const evidenceCorpus = buildFullVoteringVerifyEvidenceCorpus({
        sakId,
        selected: row,
        allOnSak: fetched.data,
        sakDetail,
      });
      return {
        ok: true,
        evidence: {
          provider: 'stortinget',
          kind: 'votering',
          matched: { sak_id: sakId, votering_id: voteringId },
          notes: ['Hentet fra data.stortinget.no/eksport/voteringer'],
          eventOccurredAt,
          eventDateOslo: isoCalendarDateInOsloFromInstant(eventOccurredAt),
          authoritativeCorpus: evidenceCorpus,
        },
      };
    }

    if (reference.kind === 'horing') {
      const horingId = reference.horing_id?.trim() ?? '';
      if (!horingId) {
        return {
          ok: false,
          certainty: 'uncertain',
          reason: 'horing krever horing_id i event_reference.',
        };
      }
      const fetched = await fetchHoring(horingId);
      if (!fetched.ok) {
        return fetched.kind === 'not_found'
          ? { ok: false, certainty: 'mismatch', reason: 'Fant ikke høringen hos Stortinget.' }
          : upstreamUncertain('høring', fetched.error);
      }
      const hearing = fetched.hearing;
      const sakIdsOnHoring = (hearing.horing_sak_info_liste ?? [])
        .map((row) => (row.sak_id != null ? String(row.sak_id) : ''))
        .filter(Boolean);
      const onPostByHoring = post.relatedHoringIds.includes(horingId);
      const onPostBySak = sakIdsOnHoring.some((id) => post.relatedSakIds.includes(id));
      if (!onPostByHoring && !onPostBySak) {
        return {
          ok: false,
          certainty: 'mismatch',
          reason: 'Høringen er ikke knyttet til innleggets sak eller høring.',
        };
      }
      const authoritativeCorpus = buildHoringAuthoritativeCorpus(hearing);
      const textCheck = validateAgainstAuthority({
        bodyMarkdown,
        userSourceCorpus: corpus,
        authoritativeCorpus,
        anchors: [{ token: horingId, requireInPublicText: false }],
        publicSubject: publicSubjectHintsFromHearing(hearing),
      });
      if (textCheck) return textCheck;

      const eventMs = hearingEventMs(hearing);
      if (eventMs == null) {
        return {
          ok: false,
          certainty: 'uncertain',
          reason: 'Kunne ikke fastslå dato for høringshendelsen.',
        };
      }
      const matchedSak =
        sakIdsOnHoring.find((id) => post.relatedSakIds.includes(id)) ?? post.relatedSakIds[0] ?? '';
      const eventOccurredAt = isoFromMs(eventMs);
      return {
        ok: true,
        evidence: {
          provider: 'stortinget',
          kind: 'horing',
          matched: { horing_id: horingId, sak_id: matchedSak },
          notes: ['Hentet fra data.stortinget.no/eksport/horinger'],
          eventOccurredAt,
          eventDateOslo: isoCalendarDateInOsloFromInstant(eventOccurredAt),
          authoritativeCorpus,
        },
      };
    }

    const sakId = reference.sak_id?.trim() ?? '';
    if (!sakId || !post.relatedSakIds.includes(sakId)) {
      return {
        ok: false,
        certainty: 'mismatch',
        reason: 'Sak-ID i event_reference matcher ikke innlegget.',
      };
    }
    const detail = await fetchSak(sakId);
    if (!detail) {
      return upstreamUncertain('sak', sakId);
    }
    const authoritativeCorpus = buildSakAuthoritativeCorpus(detail);
    const textCheck = validateAgainstAuthority({
      bodyMarkdown,
      userSourceCorpus: corpus,
      authoritativeCorpus,
      anchors: [{ token: sakId, requireInPublicText: false }],
      publicSubject: publicSubjectHintsFromSakDetail(detail),
    });
    if (textCheck) return textCheck;

    const eventMs = sakChangeEventMs(detail);
    if (eventMs == null) {
      return {
        ok: false,
        certainty: 'uncertain',
        reason: 'Kunne ikke fastslå dato for sakendringen hos Stortinget.',
      };
    }
    const eventOccurredAt = isoFromMs(eventMs);
    return {
      ok: true,
      evidence: {
        provider: 'stortinget',
        kind: 'sak',
        matched: { sak_id: sakId },
        notes: ['Hentet fra data.stortinget.no/eksport/sak'],
        eventOccurredAt,
        eventDateOslo: isoCalendarDateInOsloFromInstant(eventOccurredAt),
        authoritativeCorpus,
      },
    };
  }

  const submittedSources = sourceUrlSet(args.sourceUrls);
  let primaryCanonical: string;
  try {
    primaryCanonical = canonicalSourceUrl(reference.primary_source_url).toLowerCase();
  } catch {
    return {
      ok: false,
      certainty: 'uncertain',
      reason: 'Ugyldig primary_source_url i event_reference.',
    };
  }
  if (!submittedSources.has(primaryCanonical)) {
    return {
      ok: false,
      certainty: 'mismatch',
      reason: 'primary_source_url finnes ikke i oppdateringens kilder.',
    };
  }

  const fetched = await fetchExternal(reference.primary_source_url);
  if (!fetched.ok) {
    return {
      ok: false,
      certainty: 'uncertain',
      reason: `Kunne ikke hente primærkilden: ${fetched.error}`,
    };
  }
  const articleHtml = fetched.text;
  const parsedArticle = parseExternalArticleHtml(articleHtml);
  const authoritativeCorpus = parsedArticle.primaryBodyText;

  const sakDetails = await Promise.all(
    post.relatedSakIds.map(async (id) => fetchSak(id).catch(() => null)),
  );
  const hearingDetails = await Promise.all(
    post.relatedHoringIds.map(async (id) => {
      const result = await fetchHoringById(id);
      return result.ok ? result.hearing : null;
    }),
  );
  const trustedDocs = trustedDocumentIdentifiersForPost({
    sakDetails,
    hearings: hearingDetails,
  });

  const verificationSessionIds = collectDocumentRefVerificationSessionIds({
    textBundles: [
      ...trustedDocs,
      parsedArticle.primaryBodyText,
      parsedArticle.fullVisibleText,
      corpus,
      bodyMarkdown,
      ...sakDetails.map((detail) => detail?.henvisning ?? ''),
    ],
  });

  const documentRefIndex =
    deps.documentRefSakIndex ??
    (deps.loadDocumentRefSakIndex
      ? await deps.loadDocumentRefSakIndex()
      : await loadDocumentRefSakIndexForVerification({
          sessionIds: verificationSessionIds,
          fetchSakerForSession: deps.fetchSakerForSession,
        }));

  const linkResolution = await resolveStortingetLinksFromHrefs({
    hrefs: parsedArticle.hrefs,
    relatedSakIds: post.relatedSakIds,
    relatedHoringIds: post.relatedHoringIds,
    sakDetails,
    resolvePrpHref: deps.resolvePrpHref,
  });

  const externalEval = evaluateExternalArticleLinking({
    articleHtml,
    parsed: parsedArticle,
    trustedDocs,
    linkResolution,
    documentRefIndex,
    postSakIds: post.relatedSakIds,
  });
  if (!externalEval.ok) {
    return { ok: false, certainty: externalEval.certainty, reason: externalEval.reason };
  }

  const matchedIds = externalEval.matchedDocumentRefs;
  const hasStortingetLink =
    linkResolution.matchesPostSak || linkResolution.matchesPostHoring;

  const publicAnchors: AuthorityAnchor[] = matchedIds.map((token) => ({
    token,
    requireInPublicText: true,
  }));

  const primarySak = sakDetails.find(Boolean) ?? null;
  const textCheck = validateAgainstAuthority({
    bodyMarkdown,
    userSourceCorpus: corpus,
    authoritativeCorpus,
    anchors: publicAnchors,
    publicSubject:
      matchedIds.length > 0
        ? { documentRefs: matchedIds, titleTokens: [] }
        : publicSubjectHintsFromSakDetail(primarySak),
  });
  if (textCheck) return textCheck;

  const eventOccurredAt = extractArticleDateIsoFromHtml(articleHtml);
  if (!eventOccurredAt) {
    return {
      ok: false,
      certainty: 'uncertain',
      reason: 'Kunne ikke finne pålitelig hendelsesdato i den eksterne primærkilden.',
    };
  }

  return {
    ok: true,
    evidence: {
      provider: 'external',
      kind: 'document',
      matched: {
        primary_source_url: reference.primary_source_url,
        identifiers: matchedIds.join('; '),
        stortinget_link: hasStortingetLink ? 'yes' : 'no',
      },
      notes: [
        `Hentet primærkilde (${fetched.finalUrl})`,
        ...matchedIds.slice(0, 3).map((d) => `Dok.ref. i kilde: ${d}`),
      ],
      eventOccurredAt,
      eventDateOslo: isoCalendarDateInOsloFromInstant(eventOccurredAt),
      authoritativeCorpus,
    },
  };
}