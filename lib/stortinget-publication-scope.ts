import { DOMParser } from 'linkedom';
import type { StortingetSakDetail } from '@/lib/stortinget';

export type StortingetPublicationPageScope =
  | { kind: 'full' }
  | { kind: 'debate_sak'; agendaNumber: number }
  | { kind: 'referatsaker' }
  | { kind: 'votering'; debateDate: string; agendaNumber: number };

/** Publication labels that appear in referatsaker list items (parentheses at end of each `<li>`). */
const REFERATSAKER_PUBLICATION_REF_PATTERNS: RegExp[] = [
  /\bDokument\s+(?:8|3|4|12):\s*\d+(?:\s*(?:LS|L|S))?\s*\(\d{4}[-–]\d{4}\)/gi,
  /\bProp\.\s*\d+(?:\s*(?:LS|L|S))?\s*\(\d{4}[-–]\d{4}\)/gi,
  /\bMeld\.\s*St\.\s*\d+\s*\(\d{4}[-–]\d{4}\)/gi,
];

function normalizePublicationUrl(url: string): string {
  const trimmed = url.trim();
  return trimmed.startsWith('//') ? `https:${trimmed}` : trimmed;
}

/** Parse Stortinget referat page URL into an ingest scope (sub-section of a multi-sak export). */
export function parsePublicationPageScope(sourceUrl: string | null | undefined): StortingetPublicationPageScope {
  if (!sourceUrl?.trim()) return { kind: 'full' };

  const normalized = normalizePublicationUrl(sourceUrl);
  const url = new URL(normalized);
  const hash = url.hash.replace(/^#/, '').trim();

  const pathSegments = url.pathname.split('/').filter(Boolean);
  const lowerPath = pathSegments.map((segment) => segment.toLowerCase());
  const voteringIndex = lowerPath.lastIndexOf('voteringer');
  if (voteringIndex >= 0 || hash) {
    const fragment = hash || pathSegments[pathSegments.length - 1] || '';
    const match = /^(\d{2})(\d{2})(\d{2})-(\d+)$/i.exec(fragment);
    if (match) {
      const [, day, month, yearSuffix, agendaRaw] = match;
      const year = `20${yearSuffix}`;
      const debateDate = `${year}-${month}-${day}`;
      const agendaNumber = Number.parseInt(agendaRaw, 10);
      if (Number.isFinite(agendaNumber) && agendaNumber > 0) {
        return { kind: 'votering', debateDate, agendaNumber };
      }
    }
  }

  if (lowerPath.includes('referatsaker')) {
    return { kind: 'referatsaker' };
  }

  const lastSegment = pathSegments[pathSegments.length - 1]?.toLowerCase() ?? '';
  const refsIndex = lowerPath.findIndex((segment) => /^refs-\d{6}-\d{2}-\d{2}$/i.test(segment));
  if (refsIndex >= 0 && refsIndex < pathSegments.length - 1) {
    const tail = pathSegments[pathSegments.length - 1] ?? '';
    const agendaNumber = Number.parseInt(tail, 10);
    if (/^\d+$/.test(tail) && Number.isFinite(agendaNumber) && agendaNumber > 0) {
      return { kind: 'debate_sak', agendaNumber };
    }
  }

  if (/^\d+$/.test(lastSegment) && lastSegment.length <= 3) {
    const agendaNumber = Number.parseInt(lastSegment, 10);
    if (Number.isFinite(agendaNumber) && agendaNumber > 0) {
      return { kind: 'debate_sak', agendaNumber };
    }
  }

  return { kind: 'full' };
}

function normalizeMatchText(value: string): string {
  return value
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[-–]/g, '-')
    .trim();
}

function extractReferatsakerMatchNeedles(detail: StortingetSakDetail | null | undefined): string[] {
  // Only explicit case references, not document numbers embedded in debate
  // prose, titles or recommendations. Keep the complete number, type suffix
  // and session: a short prefix can accidentally select Prop. 106 for Prop. 10.
  const reference = detail?.henvisning;
  if (typeof reference !== 'string') return [];
  const found = new Set<string>();
  for (const pattern of REFERATSAKER_PUBLICATION_REF_PATTERNS) {
    for (const match of reference.match(pattern) ?? []) {
      found.add(normalizeMatchText(match).replace(/:\s+/g, ':'));
    }
  }
  return [...found];
}

function extractBlockMatching(html: string, openPattern: RegExp): string | null {
  const openMatch = openPattern.exec(html);
  if (openMatch?.index == null || openMatch.index < 0) return null;
  const start = openMatch.index;
  const openTag = openMatch[0];
  let depth = 1;
  let cursor = start + openTag.length;
  while (cursor < html.length && depth > 0) {
    const nextOpen = html.slice(cursor).search(/<div\b/i);
    const nextClose = html.slice(cursor).search(/<\/div>/i);
    if (nextClose < 0) break;
    const closeIndex = cursor + nextClose;
    if (nextOpen >= 0 && nextOpen < nextClose) {
      depth += 1;
      cursor = cursor + nextOpen + 4;
      continue;
    }
    depth -= 1;
    cursor = closeIndex + 6;
  }
  if (depth !== 0) return null;
  return html.slice(start, cursor);
}

function extractDivByAttribute(html: string, attrSelector: string): string | null {
  const pattern = new RegExp(`<div\\s+[^>]*${attrSelector}[^>]*>`, 'i');
  return extractBlockMatching(html, pattern);
}

function extractDebateSakHtml(
  html: string,
  issueId: string,
  scope: Extract<StortingetPublicationPageScope, { kind: 'debate_sak' }>,
): string | null {
  // One issue can occur more than once in a compound meeting. Require both
  // the official issue identity AND the agenda position in the reference URL.
  // No fallback to the first matching issue or to the complete meeting.
  try {
    const doc = new DOMParser().parseFromString(html, 'text/html') as unknown as Document;
    const matches = Array.from(doc.querySelectorAll('div.strtngt_sak[data-strtngt-sak-sakid][data-strtngt-sakskartnr]'))
      .filter(node => node.getAttribute('data-strtngt-sak-sakid') === issueId &&
        node.getAttribute('data-strtngt-sakskartnr') === String(scope.agendaNumber));
    if (matches.length !== 1 || matches[0].querySelector('div.strtngt_sak')) return null;
    return matches[0].outerHTML;
  } catch {
    return null;
  }
}

function extractVoteringHtml(
  html: string,
  issueId: string,
  scope: Extract<StortingetPublicationPageScope, { kind: 'votering' }>,
): string | null {
  try {
    const doc = new DOMParser().parseFromString(html, 'text/html') as unknown as Document;
    const matches = Array.from(doc.querySelectorAll('div.strtngt_voteringer[data-strtngt-sakid][data-strtngt-sakskartnr][data-strtngt-debattdato]'))
      .filter(node => node.getAttribute('data-strtngt-sakid') === issueId &&
        node.getAttribute('data-strtngt-sakskartnr') === String(scope.agendaNumber) &&
        node.getAttribute('data-strtngt-debattdato') === scope.debateDate);
    return matches.length === 1 && !matches[0].querySelector('div.strtngt_voteringer') ? matches[0].outerHTML : null;
  } catch {
    return null;
  }
}

function extractReferatsakerListItem(html: string, detail: StortingetSakDetail | null | undefined): string | null {
  const referatBlock = extractDivByAttribute(html, "class='strtngt_sakreferat'");
  if (!referatBlock) return null;

  const henvisninger = extractReferatsakerMatchNeedles(detail);
  if (henvisninger.length === 0) return null;

  const itemPattern = /<li class='strtngt_pkt'>[\s\S]*?<\/li>/gi;
  const matchedItems: string[] = [];
  let itemMatch: RegExpExecArray | null;
  while ((itemMatch = itemPattern.exec(referatBlock)) !== null) {
    const itemHtml = itemMatch[0];
    const plain = normalizeMatchText(itemHtml.replace(/<[^>]+>/g, ' ')).replace(/:\s+/g, ':');
    if (henvisninger.some((needle) => plain.includes(needle))) {
      matchedItems.push(itemHtml);
    }
  }
  if (matchedItems.length !== 1) return null;
  return `<div class='strtngt_sakreferat'>${matchedItems[0]}</div>`;
}

/**
 * Reduce a full Stortinget referat export to the HTML slice that belongs to one sak,
 * based on lenke_url scope. Returns null when the slice cannot be identified safely.
 */
export function scopeStortingetPublicationHtml(
  html: string,
  args: {
    sourceUrl: string | null;
    issueId: string;
    detail?: StortingetSakDetail | null;
  },
): string | null {
  const scope = parsePublicationPageScope(args.sourceUrl);
  switch (scope.kind) {
    case 'full':
      return html;
    case 'debate_sak':
      return extractDebateSakHtml(html, args.issueId, scope);
    case 'votering':
      return extractVoteringHtml(html, args.issueId, scope);
    case 'referatsaker':
      return extractReferatsakerListItem(html, args.detail ?? null);
    default: {
      const _exhaustive: never = scope;
      return _exhaustive;
    }
  }
}
/**
 * Case-specific RAG ingest cannot prove case relevance from an unscoped
 * plenary transcript. Keep the original reference accessible, but abstain
 * from indexing its complete text as case evidence. Existing ready records
 * are not rewritten by this helper; legacy repair needs a separate dry run.
 */
export function scopeStortingetPublicationForCaseIngest(
  html: string,
  args: {
    sourceUrl: string | null;
    issueId: string;
    documentType: string | null;
    exportId: string;
    detail?: StortingetSakDetail | null;
  },
): string | null {
  try {
    const scope = parsePublicationPageScope(args.sourceUrl);
    const transcript = args.documentType === '10' || /^refs-/i.test(args.exportId);
    if (transcript) {
      if (scope.kind === 'full' || !args.sourceUrl) return null;
      const ref = new URL(normalizePublicationUrl(args.sourceUrl));
      if (ref.protocol !== 'https:' || !['stortinget.no', 'www.stortinget.no'].includes(ref.hostname) ||
          ref.username || ref.password || ref.port ||
          !ref.pathname.split('/').some(segment => segment.toLowerCase() === args.exportId.toLowerCase())) return null;
    }
    return scopeStortingetPublicationHtml(html, args);
  } catch {
    // A malformed reference is not evidence, and must not stop the case run.
    return null;
  }
}
