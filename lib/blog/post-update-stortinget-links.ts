import type { StortingetSakDetail } from '@/lib/stortinget';
import {
  documentReferencesCanonicallyEqual,
  extractDocumentReferenceTokens,
  normalizeDocumentRefSourceText,
  parseCanonicalDocumentRef,
} from '@/lib/blog/post-update-document-ref';

export type StortingetHrefResolution = {
  matchesPostSak: boolean;
  matchesPostHoring: boolean;
  prpMapsToPostDocument: boolean;
};

function decodeHref(raw: string): string {
  try {
    return decodeURIComponent(normalizeDocumentRefSourceText(raw));
  } catch {
    return normalizeDocumentRefSourceText(raw);
  }
}

/** PRP-lenker: /id/PRP/{nr}/{sesjon}/ → Prop. {nr} L ({sesjon}) */
function propLabelFromPrpPath(pathname: string): string | null {
  const match = /\/id\/PRP\/(\d+)\/([^/?#]+)\/?/i.exec(pathname);
  if (!match) return null;
  const number = match[1];
  const session = match[2].replace(/_/g, '-');
  return `Prop. ${number} L (${session})`;
}

function hrefMatchesSakId(href: string, sakId: string): boolean {
  const lower = href.toLowerCase();
  const id = sakId.trim();
  if (!id) return false;
  if (/horing/i.test(href)) return false;
  if (new RegExp(`[?&]p=${id}(?:&|#|$)`, 'i').test(href) && /\/sak\//i.test(href)) return true;
  if (new RegExp(`sakid=${id}(?:&|#|$)`, 'i').test(href)) return true;
  if (lower.includes(`/sak/${id}`)) return true;
  return false;
}

function hrefMatchesHoringId(href: string, horingId: string): boolean {
  const lower = href.toLowerCase();
  const id = horingId.trim();
  if (!id) return false;
  if (!/horing/i.test(href)) return false;
  if (new RegExp(`[?&]p=${id}(?:&|#|$)`, 'i').test(href)) return true;
  if (new RegExp(`horingid=${id}(?:&|#|$)`, 'i').test(href)) return true;
  if (lower.includes(`/horing/${id}`)) return true;
  return false;
}

function prpHrefMapsToPost(href: string, sakDetails: (StortingetSakDetail | null)[]): boolean {
  let pathname = href;
  try {
    pathname = new URL(href, 'https://www.stortinget.no').pathname;
  } catch {
  }
  const propLabel = propLabelFromPrpPath(pathname);
  if (!propLabel) return false;
  for (const detail of sakDetails) {
    if (!detail?.henvisning) continue;
    for (const token of extractDocumentReferenceTokens(detail.henvisning)) {
      if (documentReferencesCanonicallyEqual(token, propLabel)) return true;
    }
  }
  return false;
}

export function resolveStortingetLinksFromHrefs(args: {
  hrefs: string[];
  relatedSakIds: string[];
  relatedHoringIds: string[];
  sakDetails: (StortingetSakDetail | null)[];
}): StortingetHrefResolution {
  let matchesPostSak = false;
  let matchesPostHoring = false;
  let prpMapsToPostDocument = false;

  for (const raw of args.hrefs) {
    const href = decodeHref(raw);
    if (!href.includes('stortinget.no')) continue;

    for (const sakId of args.relatedSakIds) {
      if (hrefMatchesSakId(href, sakId)) {
        matchesPostSak = true;
      }
    }
    for (const horingId of args.relatedHoringIds) {
      if (hrefMatchesHoringId(href, horingId)) {
        matchesPostHoring = true;
      }
    }
    if (prpHrefMapsToPost(href, args.sakDetails)) {
      prpMapsToPostDocument = true;
    }
  }

  return { matchesPostSak, matchesPostHoring, prpMapsToPostDocument };
}

/** @deprecated bruk resolveStortingetLinksFromHrefs */
export function corpusLinksToStortingetCase(
  _corpus: string,
  _sakIds: string[],
  _horingIds: string[],
): boolean {
  return false;
}

export function prpCanonicalFromHref(href: string): ReturnType<typeof parseCanonicalDocumentRef> {
  let pathname = href;
  try {
    pathname = new URL(href, 'https://www.stortinget.no').pathname;
  } catch {
  }
  const label = propLabelFromPrpPath(pathname);
  return label ? parseCanonicalDocumentRef(label) : null;
}