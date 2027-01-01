import type { StortingetSakDetail } from '@/lib/stortinget';
import { safeResolveHttpsUrl } from '@/lib/blog/post-update-safe-fetch';
import { decodeHtmlEntities } from '@/lib/blog/post-update-document-ref';

export type StortingetHrefResolution = {
  matchesPostSak: boolean;
  matchesPostHoring: boolean;
  /** PRP-lenke som slo opp til innleggets sak (sak_id). */
  prpMapsToPostDocument: boolean;
  /** PRP eller direkte sakslenke peker på en annen sak enn innleggets. */
  foreignSakLink: boolean;
};

export type ResolvePrpHrefToSakId = (href: string) => Promise<string | null>;

/** Only absolute, direct Stortinget HTTPS links count as source evidence. */
function officialStortingetUrl(raw: string): URL | null {
  try {
    const href = decodeHtmlEntities(raw).trim();
    if (!/^https:\/\//i.test(href) || /[\u0000-\u0020\u007f\\]/.test(href)) return null;
    const url = new URL(href);
    if (url.protocol !== 'https:' || url.username || url.password || url.port ||
      !['www.stortinget.no', 'stortinget.no'].includes(url.hostname)) return null;
    return url;
  } catch {
    return null;
  }
}

function numericQuery(url: URL, key: string): string | null {
  const values = url.searchParams.getAll(key);
  return values.length === 1 && /^\d+$/.test(values[0]) ? values[0] : null;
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

export function extractSakIdFromStortingetUrl(href: string): string | null {
  const url = officialStortingetUrl(href);
  if (!url || !/^\/no\/Saker-og-publikasjoner\/Saker\/Sak\/?$/i.test(url.pathname)) return null;
  return numericQuery(url, 'p');
}

/** The hearing listing is not evidence of a specific hearing. */
export function extractHoringIdFromStortingetUrl(href: string): string | null {
  const url = officialStortingetUrl(href);
  if (!url || !/^\/no\/Hva-skjer-pa-Stortinget\/Horing\/horing\/?$/i.test(url.pathname)) return null;
  return numericQuery(url, 'h');
}

function normalizeSakIdSet(ids: string[]): Set<string> {
  return new Set(ids.map((id) => id.trim()).filter(Boolean));
}

function hrefMatchesSakId(href: string, sakId: string): boolean {
  const extracted = extractSakIdFromStortingetUrl(href);
  return extracted != null && extracted === sakId.trim();
}

function hrefMatchesHoringId(href: string, horingId: string): boolean {
  const extracted = extractHoringIdFromStortingetUrl(href);
  return extracted != null && extracted === horingId.trim();
}

function foreignSakIdFromHref(href: string, relatedSakIds: Set<string>): string | null {
  const sakId = extractSakIdFromStortingetUrl(href);
  if (!sakId) return null;
  if (relatedSakIds.size === 0) return null;
  return relatedSakIds.has(sakId) ? null : sakId;
}

export async function defaultResolvePrpHrefToSakId(href: string): Promise<string | null> {
  if (!officialStortingetUrl(href) || !isStortingetPrpHref(href)) return null;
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
    const url = officialStortingetUrl(raw);
    if (!url) continue;
    const href = url.href;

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