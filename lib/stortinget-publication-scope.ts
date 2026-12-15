import type { StortingetSakDetail } from '@/lib/stortinget';

export type StortingetPublicationPageScope =
  | { kind: 'full' }
  | { kind: 'debate_sak'; agendaNumber: number }
  | { kind: 'referatsaker' }
  | { kind: 'votering'; debateDate: string; agendaNumber: number };

/** Publication labels that appear in referatsaker list items (parentheses at end of each `<li>`). */
const REFERATSAKER_PUBLICATION_REF_PATTERNS: RegExp[] = [
  /\bDokument\s+8:\s*[\d]+(?:\s*(?:LS|L|S))?(?:\s*\(\d{4}[-–]\d{4}\))?/gi,
  /\bDokument\s+(?:3|4|12):\s*[^,]+(?:\s*\(\d{4}[-–]\d{4}\))?/gi,
  /\bProp\.\s*\d+(?:\s*(?:LS|L|S))?(?:\s*\(\d{4}[-–]\d{4}\))?/gi,
  /\bMeld\.\s*St\.\s*\d+(?:\s*\(\d{4}[-–]\d{4}\))?/gi,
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

function publicationRefMatchNeedles(raw: string): string[] {
  const normalized = normalizeMatchText(raw);
  const needles = [normalized];
  const withoutSession = normalized.replace(/\s*\(\d{4}-\d{4}\)\s*$/, '').trim();
  if (withoutSession && withoutSession !== normalized) {
    needles.push(withoutSession);
  }
  const short = normalized.match(
    /(?:dokument\s+(?:8:\s*[\d]+|(?:3|4|12):\s*[\d]+)|prop\.\s*\d+(?:\s*(?:ls|l|s))?|meld\.\s*st\.\s*\d+)(?:\s*\(\d{4}-\d{4}\))?/,
  );
  if (short?.[0]) needles.push(short[0]);
  return needles;
}

function extractReferatsakerMatchNeedles(detail: StortingetSakDetail | null | undefined): string[] {
  const blobs = [detail?.henvisning, detail?.innstillingstekst, detail?.korttittel, detail?.tittel];
  const found = new Set<string>();
  for (const blob of blobs) {
    if (!blob || typeof blob !== 'string') continue;
    for (const pattern of REFERATSAKER_PUBLICATION_REF_PATTERNS) {
      pattern.lastIndex = 0;
      const matches = blob.match(pattern) ?? [];
      for (const raw of matches) {
        for (const needle of publicationRefMatchNeedles(raw)) {
          found.add(needle);
        }
      }
    }
  }
  return [...found];
}

function extractFirstMatch(html: string, pattern: RegExp): string | null {
  const match = pattern.exec(html);
  return match?.[1] ?? null;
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
  _scope: Extract<StortingetPublicationPageScope, { kind: 'debate_sak' }>,
): string | null {
  return extractDivByAttribute(html, `data-strtngt-sak-sakid=['"]${issueId}['"]`);
}

function extractVoteringHtml(
  html: string,
  issueId: string,
  scope: Extract<StortingetPublicationPageScope, { kind: 'votering' }>,
): string | null {
  const blockPattern = new RegExp(
    `<div\\s+class='strtngt_voteringer'([^>]*)>`,
    'gi',
  );
  let match: RegExpExecArray | null;
  while ((match = blockPattern.exec(html)) !== null) {
    const attrs = match[1] ?? '';
    const sakId = extractFirstMatch(attrs, /data-strtngt-sakid=['"](\d+)['"]/i);
    const agendaNumber = extractFirstMatch(attrs, /data-strtngt-sakskartnr=['"](\d+)['"]/i);
    const debateDate = extractFirstMatch(attrs, /data-strtngt-debattdato=['"](\d{4}-\d{2}-\d{2})['"]/i);
    if (debateDate !== scope.debateDate) continue;
    if (agendaNumber !== String(scope.agendaNumber)) continue;
    if (sakId && sakId !== issueId) continue;

    const start = match.index;
    const openTag = match[0];
    let depth = 1;
    let cursor = start + openTag.length;
    while (cursor < html.length && depth > 0) {
      const slice = html.slice(cursor);
      const nextOpen = slice.search(/<div\b/i);
      const nextClose = slice.search(/<\/div>/i);
      if (nextClose < 0) break;
      if (nextOpen >= 0 && nextOpen < nextClose) {
        depth += 1;
        cursor += nextOpen + 4;
        continue;
      }
      depth -= 1;
      cursor += nextClose + 6;
    }
    if (depth === 0) {
      return html.slice(start, cursor);
    }
  }
  return null;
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
    const plain = normalizeMatchText(itemHtml.replace(/<[^>]+>/g, ' '));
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