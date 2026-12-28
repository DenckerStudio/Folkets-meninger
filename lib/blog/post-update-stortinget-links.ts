import type { StortingetSakDetail } from '@/lib/stortinget';
import {
  documentReferenceMatchesPropNumberAndSession,
  normalizeDocumentRefSourceText,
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

export type PrpPathIdentity = {
  propNumber: number;
  sessionStart: number;
  sessionEnd: number;
};

/** /id/PRP/{nr}/{sesjon}/{kode} — sesjon ofte 20262027 → 2026–2027. */
export function parsePrpPath(pathname: string): PrpPathIdentity | null {
  const match = /\/id\/PRP\/(\d+)\/([^/?#]+)(?:\/[^/?#]*)?\/?/i.exec(pathname);
  if (!match) return null;
  const propNumber = Number.parseInt(match[1], 10);
  const sessionRaw = match[2].replace(/_/g, '-');
  const compact = /^(\d{4})(\d{4})$/.exec(sessionRaw.replace(/\D/g, ''));
  if (compact) {
    return {
      propNumber,
      sessionStart: Number.parseInt(compact[1], 10),
      sessionEnd: Number.parseInt(compact[2], 10),
    };
  }
  const dashed = /^(\d{4})\s*-\s*(\d{4})$/.exec(sessionRaw);
  if (dashed) {
    return {
      propNumber,
      sessionStart: Number.parseInt(dashed[1], 10),
      sessionEnd: Number.parseInt(dashed[2], 10),
    };
  }
  return null;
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
    /* keep raw */
  }
  const prp = parsePrpPath(pathname);
  if (!prp) return false;
  for (const detail of sakDetails) {
    const henvisning = detail?.henvisning?.trim();
    if (!henvisning) continue;
    if (
      documentReferenceMatchesPropNumberAndSession(
        henvisning,
        prp.propNumber,
        prp.sessionStart,
        prp.sessionEnd,
      )
    ) {
      return true;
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

export function prpIdentityFromHref(href: string): PrpPathIdentity | null {
  let pathname = href;
  try {
    pathname = new URL(href, 'https://www.stortinget.no').pathname;
  } catch {
    /* keep raw */
  }
  return parsePrpPath(pathname);
}