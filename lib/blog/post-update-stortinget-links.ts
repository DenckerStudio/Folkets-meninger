import type { StortingetSakDetail } from '@/lib/stortinget';
import { safeResolveHttpsUrl } from '@/lib/blog/post-update-safe-fetch';
import { normalizeDocumentRefSourceText } from '@/lib/blog/post-update-document-ref';

export type StortingetHrefResolution = {
  matchesPostSak: boolean;
  matchesPostHoring: boolean;
  /** PRP-lenke som slo opp til innleggets sak (sak_id). */
  prpMapsToPostDocument: boolean;
  /** PRP eller direkte sakslenke peker på en annen sak enn innleggets. */
  foreignSakLink: boolean;
};

export type ResolvePrpHrefToSakId = (href: string) => Promise<string | null>;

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

export function isStortingetPrpHref(href: string): boolean {
  try {
    const pathname = new URL(href, 'https://www.stortinget.no').pathname;
    return /\/id\/PRP\//i.test(pathname);
  } catch {
    return false;
  }
}

export function extractSakIdFromStortingetUrl(url: string): string | null {
  if (/horing/i.test(url)) {
    const match = /[?&]p=(\d+)(?:&|#|$)/i.exec(url);
    return match && /\/horing\//i.test(url) ? match[1] : null;
  }
  if (!/\/sak\//i.test(url)) return null;
  const match = /[?&]p=(\d+)(?:&|#|$)/i.exec(url);
  return match?.[1] ?? null;
}

function normalizeSakIdSet(ids: string[]): Set<string> {
  return new Set(ids.map((id) => id.trim()).filter(Boolean));
}

function hrefMatchesSakId(href: string, sakId: string): boolean {
  const extracted = extractSakIdFromStortingetUrl(href);
  return extracted != null && extracted === sakId.trim();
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

function foreignSakIdFromHref(href: string, relatedSakIds: Set<string>): string | null {
  const sakId = extractSakIdFromStortingetUrl(href);
  if (!sakId) return null;
  if (relatedSakIds.size === 0) return null;
  return relatedSakIds.has(sakId) ? null : sakId;
}

export async function defaultResolvePrpHrefToSakId(href: string): Promise<string | null> {
  if (!href.includes('stortinget.no') || !isStortingetPrpHref(href)) return null;
  const resolved = await safeResolveHttpsUrl(href);
  if (!resolved.ok) return null;
  return extractSakIdFromStortingetUrl(resolved.finalUrl);
}

export async function resolveStortingetLinksFromHrefs(args: {
  hrefs: string[];
  relatedSakIds: string[];
  relatedHoringIds: string[];
  sakDetails: (StortingetSakDetail | null)[];
  resolvePrpHref?: ResolvePrpHrefToSakId;
}): Promise<StortingetHrefResolution> {
  const relatedSaks = normalizeSakIdSet(args.relatedSakIds);
  const resolver = args.resolvePrpHref ?? defaultResolvePrpHrefToSakId;

  let matchesPostSak = false;
  let matchesPostHoring = false;
  let prpMapsToPostDocument = false;
  let foreignSakLink = false;

  const prpHrefs = new Set<string>();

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

    const foreign = foreignSakIdFromHref(href, relatedSaks);
    if (foreign) {
      foreignSakLink = true;
    }

    if (isStortingetPrpHref(href)) {
      prpHrefs.add(href);
    }
  }

  for (const href of prpHrefs) {
    const resolvedSakId = await resolver(href);
    if (!resolvedSakId) continue;
    if (relatedSaks.has(resolvedSakId)) {
      matchesPostSak = true;
      prpMapsToPostDocument = true;
    } else if (relatedSaks.size > 0) {
      foreignSakLink = true;
    }
  }

  return { matchesPostSak, matchesPostHoring, prpMapsToPostDocument, foreignSakLink };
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