/** Vanlige relative tidsord som ikke skal stå i faktatekst (kun eksakte datoer). */
const RELATIVE_TIME_PATTERNS: Array<{ id: string; pattern: RegExp }> = [
  { id: 'i-gar', pattern: /\bi går\b/i },
  { id: 'i-dag', pattern: /\bi dag\b/i },
  { id: 'nylig', pattern: /\bnylig(?:e)?\b/i },
  { id: 'forrige-uke', pattern: /\bforrige uke\b/i },
  { id: 'forrige-maned', pattern: /\bforrige måned\b/i },
  { id: 'sist-uke', pattern: /\bsist(?:e)? uke\b/i },
  { id: 'denne-uken', pattern: /\bdenne uken\b/i },
  { id: 'denne-maneden', pattern: /\bdenne måneden\b/i },
  { id: 'i-ar', pattern: /\bi år\b/i },
  { id: 'i-fjor', pattern: /\bi fjor\b/i },
  { id: 'nylighetsord', pattern: /\bnettopp\b/i },
  { id: 'na', pattern: /(?:^|[^\p{L}\d_])(nå|for tiden|om dagen)(?:[^\p{L}\d_]|$)/iu },
  { id: 'pa-naavaerende', pattern: /\bpå nåværende tidspunkt\b/i },
];

/** Ord som ofte signaliserer motivtilskrivning — flagges før lagring. */
const MOTIVE_WORD_PATTERNS: Array<{ id: string; pattern: RegExp; label: string }> = [
  { id: 'fordi', pattern: /\bfordi\b/i, label: '«fordi»' },
  { id: 'grunnet', pattern: /\bgrunnet\b/i, label: '«grunnet»' },
  { id: 'for-a', pattern: /\bfor å\b/i, label: '«for å»' },
  { id: 'onsker', pattern: /\b(ønsker|vil gjerne)\b/i, label: 'ønske/«vil gjerne»' },
  { id: 'planlegger', pattern: /\bplanlegger\b/i, label: '«planlegger»' },
  { id: 'bevisst', pattern: /\bbevisst\b/i, label: '«bevisst»' },
  { id: 'motiveres', pattern: /\bmotiveres\b/i, label: '«motiveres»' },
  { id: 'agenda', pattern: /\bagenda\b/i, label: '«agenda»' },
  { id: 'skjult', pattern: /\bskjult(?:e)? (?:motiv|hensyn)\b/i, label: 'skjult motiv/hensyn' },
];

const VOTED_AGAINST_PHRASE = /\b(stemte|stemt|stemmer)\s+mot\b/i;

export type EditorialTextScan = {
  relativeTime: string[];
  motiveWords: string[];
  votedAgainstWithoutCheck: boolean;
};

function scanPatterns(
  text: string,
  patterns: Array<{ id: string; pattern: RegExp; label?: string }>,
  labelKey: 'id' | 'label' = 'id',
): string[] {
  const hits = new Set<string>();
  for (const entry of patterns) {
    if (entry.pattern.test(text)) {
      hits.add(labelKey === 'label' && entry.label ? entry.label : entry.id);
    }
  }
  return [...hits];
}

export function scanEditorialTextFields(fields: string[]): EditorialTextScan {
  const combined = fields.filter(Boolean).join('\n');
  return {
    relativeTime: scanPatterns(combined, RELATIVE_TIME_PATTERNS),
    motiveWords: scanPatterns(combined, MOTIVE_WORD_PATTERNS, 'label'),
    votedAgainstWithoutCheck: false,
  };
}

export function scanWithVoteAgainstContext(
  fields: string[],
  votePosition: string,
  alternativeProposalChecked: boolean,
): EditorialTextScan {
  const combined = fields.filter(Boolean).join('\n');
  const base = scanEditorialTextFields(fields);
  const describesVotedAgainst = VOTED_AGAINST_PHRASE.test(combined);
  const voteIsMot = votePosition === 'mot';
  base.votedAgainstWithoutCheck =
    (voteIsMot || describesVotedAgainst) && !alternativeProposalChecked;
  return base;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isExactIsoDate(value: string): boolean {
  const trimmed = value.trim();
  if (!ISO_DATE.test(trimmed)) return false;
  const parsed = Date.parse(`${trimmed}T12:00:00Z`);
  if (!Number.isFinite(parsed)) return false;
  const [y, m, d] = trimmed.split('-').map((part) => Number(part));
  const utc = new Date(parsed);
  return (
    utc.getUTCFullYear() === y && utc.getUTCMonth() + 1 === m && utc.getUTCDate() === d
  );
}

export function containsRelativeTimeWords(value: string): boolean {
  return scanPatterns(value, RELATIVE_TIME_PATTERNS).length > 0;
}