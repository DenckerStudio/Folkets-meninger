import {
  isIncompleteCanonicalDocumentRef,
  parseCanonicalDocumentRef,
} from '@/lib/blog/post-update-document-ref';
import type { DocumentRefSakIndex } from '@/lib/blog/post-update-document-ref-uniqueness';
import {
  documentRefRequiresSakConfirmation,
  isDocumentRefDistinguishingForPost,
} from '@/lib/blog/post-update-document-ref-uniqueness';
import {
  documentRefMatchesTrusted,
  extractDocumentReferenceTokens,
  findTrustedDocumentRefsInText,
} from '@/lib/blog/post-update-public-identifiers';
import type { ParsedExternalArticleHtml } from '@/lib/blog/post-update-html-article';
import { extractPrimarySubjectText } from '@/lib/blog/post-update-html-article';
import type { StortingetHrefResolution } from '@/lib/blog/post-update-stortinget-links';

export type ExternalArticleLinkEvaluation =
  | { ok: true; matchedDocumentRefs: string[] }
  | { ok: false; certainty: 'mismatch' | 'uncertain'; reason: string };

function hasDistinguishingConfirmation(args: {
  matchedDocs: string[];
  linkResolution: StortingetHrefResolution;
  documentRefIndex: DocumentRefSakIndex;
  postSakIds: string[];
}): boolean {
  if (args.linkResolution.matchesPostSak || args.linkResolution.matchesPostHoring) {
    return true;
  }
  return args.matchedDocs.some((doc) =>
    isDocumentRefDistinguishingForPost({
      index: args.documentRefIndex,
      documentRef: doc,
      postSakIds: args.postSakIds,
    }),
  );
}

function allMatchedDocsRequireSakConfirmation(args: {
  matchedDocs: string[];
  documentRefIndex: DocumentRefSakIndex;
}): boolean {
  if (args.matchedDocs.length === 0) return false;
  return args.matchedDocs.every((doc) =>
    documentRefRequiresSakConfirmation(args.documentRefIndex, doc),
  );
}

function detectPrimaryDocumentRef(articleHtml: string, primaryBodyText: string): string | null {
  const subject = extractPrimarySubjectText(articleHtml);
  const fromSubject = subject ? extractDocumentReferenceTokens(subject) : [];
  if (fromSubject[0]) return fromSubject[0];
  const fromLead = extractDocumentReferenceTokens(primaryBodyText.slice(0, 600));
  return fromLead[0] ?? null;
}

export function evaluateExternalArticleLinking(args: {
  articleHtml: string;
  parsed: ParsedExternalArticleHtml;
  trustedDocs: string[];
  linkResolution: StortingetHrefResolution;
  documentRefIndex: DocumentRefSakIndex;
  postSakIds: string[];
}): ExternalArticleLinkEvaluation {
  const { parsed, trustedDocs, linkResolution } = args;

  if (linkResolution.foreignSakLink) {
    return {
      ok: false,
      certainty: 'uncertain',
      reason:
        'Stortinget-lenke i artikkelen peker på en annen sak enn innleggets — kan ikke auto-publiseres.',
    };
  }

  const matchedInPrimary = findTrustedDocumentRefsInText(parsed.primaryBodyText, trustedDocs);
  const matchedInFullArticle = findTrustedDocumentRefsInText(parsed.fullVisibleText, trustedDocs);

  const incompleteDok8InPrimary = extractDocumentReferenceTokens(parsed.primaryBodyText).some(
    (token) => {
      const parsedRef = parseCanonicalDocumentRef(token);
      return parsedRef?.kind === 'dokument_8' && isIncompleteCanonicalDocumentRef(parsedRef);
    },
  );
  if (
    incompleteDok8InPrimary &&
    trustedDocs.some((entry) => parseCanonicalDocumentRef(entry)?.kind === 'dokument_8')
  ) {
    return {
      ok: false,
      certainty: 'uncertain',
      reason:
        'Dokument 8-referanse uten stortingsperiode er for svak til sikker auto-publisering.',
    };
  }

  if (matchedInFullArticle.length > 0 && matchedInPrimary.length === 0) {
    return {
      ok: false,
      certainty: 'uncertain',
      reason:
        'Dokumentreferansen finnes bare i relaterte eller tilleggsseksjoner, ikke i artikkelteksten.',
    };
  }

  const primaryRef = detectPrimaryDocumentRef(args.articleHtml, parsed.primaryBodyText);
  if (primaryRef && trustedDocs.length > 0 && !documentRefMatchesTrusted(primaryRef, trustedDocs)) {
    return {
      ok: false,
      certainty: 'mismatch',
      reason: `Artikkelens hovedtema (${primaryRef}) matcher ikke innleggets sak.`,
    };
  }

  const hasTrustedInBody = matchedInPrimary.length > 0;
  const hasTrustedLink = linkResolution.matchesPostSak || linkResolution.matchesPostHoring;

  if (!hasTrustedInBody && !hasTrustedLink) {
    return {
      ok: false,
      certainty: 'uncertain',
      reason:
        'Ekstern artikkel mangler eksakt Prop./Innst./Meld./Dokument 8 eller lenke til innleggets sak/høring.',
    };
  }

  if (
    hasTrustedInBody &&
  allMatchedDocsRequireSakConfirmation({
      matchedDocs: matchedInPrimary,
      documentRefIndex: args.documentRefIndex,
    }) &&
    !hasDistinguishingConfirmation({
      matchedDocs: matchedInPrimary,
      linkResolution,
      documentRefIndex: args.documentRefIndex,
      postSakIds: args.postSakIds,
    })
  ) {
    return {
      ok: false,
      certainty: 'uncertain',
      reason:
        'Dokumentreferansen deles av flere Stortinget-saker (eller unikhet er ukjent) — krever sakslenke, løst PRP-treff eller unik Innst.',
    };
  }

  return { ok: true, matchedDocumentRefs: matchedInPrimary };
}