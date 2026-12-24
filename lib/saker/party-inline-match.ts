import { PARTY_LABELS } from '@/lib/stortinget-votering-rag';

export type PartyInlineMatch = {
  partyId: string;
  /** Teksten som ble matchet i kilden. */
  matchedText: string;
  start: number;
  end: number;
};

export type PartyInlineSegment =
  | { kind: 'text'; value: string }
  | { kind: 'party'; value: string; partyId: string };

type PartyPattern = {
  partyId: string;
  source: string;
  flags: string;
};

/**
 * Lengste treff først. Korte koder som A/H/R/V er utelatt med vilje.
 * `Sp` og `Ap` krever tydelige ordgrenser (ikke «spør», «spist» …).
 */
const PARTY_PATTERNS: PartyPattern[] = [
  { partyId: 'A', source: String.raw`Arbeiderpartiet`, flags: 'gu' },
  { partyId: 'H', source: String.raw`Høyre`, flags: 'gu' },
  { partyId: 'FrP', source: String.raw`Fremskrittspartiet`, flags: 'gu' },
  { partyId: 'SV', source: String.raw`Sosialistisk\s+Venstreparti`, flags: 'gu' },
  { partyId: 'Sp', source: String.raw`Senterpartiet`, flags: 'gu' },
  { partyId: 'R', source: String.raw`Rødt`, flags: 'gu' },
  { partyId: 'MDG', source: String.raw`Miljøpartiet\s+De\s+Grønne`, flags: 'gu' },
  { partyId: 'KrF', source: String.raw`Kristelig\s+Folkeparti`, flags: 'gu' },
  { partyId: 'V', source: String.raw`(?<![\p{L}])Venstre(?![\p{L}])`, flags: 'gu' },
  { partyId: 'FrP', source: String.raw`FrP`, flags: 'g' },
  { partyId: 'MDG', source: String.raw`MDG`, flags: 'g' },
  { partyId: 'KrF', source: String.raw`KrF`, flags: 'g' },
  { partyId: 'SV', source: String.raw`SV`, flags: 'g' },
  { partyId: 'A', source: String.raw`Ap`, flags: 'g' },
  {
    partyId: 'Sp',
    source: String.raw`(?<![\p{L}])Sp(?![\p{L}])`,
    flags: 'gu',
  },
];

const LETTER_CLASS = String.raw`[\p{L}]`;

function isLetterAt(text: string, index: number): boolean {
  if (index < 0 || index >= text.length) return false;
  return new RegExp(LETTER_CLASS, 'u').test(text[index] ?? '');
}

function hasWordBoundary(text: string, start: number, end: number): boolean {
  return !isLetterAt(text, start - 1) && !isLetterAt(text, end);
}

function findAllMatches(text: string): PartyInlineMatch[] {
  const matches: PartyInlineMatch[] = [];

  for (const pattern of PARTY_PATTERNS) {
    const re = new RegExp(pattern.source, pattern.flags);
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const matchedText = m[0];
      const start = m.index;
      const end = start + matchedText.length;
      if (!hasWordBoundary(text, start, end) && pattern.partyId !== 'Sp') continue;
      matches.push({ partyId: pattern.partyId, matchedText, start, end });
    }
  }

  matches.sort((a, b) => a.start - b.start || b.end - a.end - (a.end - a.start));
  return matches;
}

export function findPartyInlineMatches(text: string): PartyInlineMatch[] {
  if (!text) return [];
  const raw = findAllMatches(text);
  const taken: Array<{ start: number; end: number }> = [];
  const out: PartyInlineMatch[] = [];

  for (const match of raw) {
    const overlaps = taken.some(
      (span) => match.start < span.end && match.end > span.start,
    );
    if (overlaps) continue;
    taken.push({ start: match.start, end: match.end });
    out.push(match);
  }

  return out;
}

/**
 * Deler tekst i segmenter. Respekterer `claimedPartyIds`: maks én markering per parti
 * (første forekomst vinner).
 */
export function segmentPartyInlineText(
  text: string,
  claimedPartyIds: ReadonlySet<string>,
): { segments: PartyInlineSegment[]; newlyClaimed: string[] } {
  if (!text) return { segments: [], newlyClaimed: [] };

  const matches = findPartyInlineMatches(text);
  const segments: PartyInlineSegment[] = [];
  const newlyClaimed: string[] = [];
  let cursor = 0;

  const accepted: PartyInlineMatch[] = [];
  const localSpans: Array<{ start: number; end: number }> = [];
  const localParties = new Set<string>();

  for (const match of matches) {
    if (claimedPartyIds.has(match.partyId) || localParties.has(match.partyId)) continue;
    const overlaps = localSpans.some(
      (span) => match.start < span.end && match.end > span.start,
    );
    if (overlaps) continue;
    accepted.push(match);
    localParties.add(match.partyId);
    localSpans.push({ start: match.start, end: match.end });
    newlyClaimed.push(match.partyId);
  }

  if (accepted.length === 0) {
    return { segments: [{ kind: 'text', value: text }], newlyClaimed: [] };
  }

  for (const match of accepted) {
    if (match.start > cursor) {
      segments.push({ kind: 'text', value: text.slice(cursor, match.start) });
    }
    segments.push({
      kind: 'party',
      value: match.matchedText,
      partyId: match.partyId,
    });
    cursor = match.end;
  }

  if (cursor < text.length) {
    segments.push({ kind: 'text', value: text.slice(cursor) });
  }

  return { segments, newlyClaimed };
}

export function partyInlineDisplayName(partyId: string): string {
  return PARTY_LABELS[partyId] ?? partyId;
}

/** For tester — bekreft at mønsterlisten ikke matcher enkeltbokstaver eller tilfeldige ord. */
export function partyInlineMatchCount(text: string): number {
  return findPartyInlineMatches(text).length;
}