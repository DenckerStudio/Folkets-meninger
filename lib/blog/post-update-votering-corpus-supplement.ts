import type { StortingetSakDetail } from '@/lib/stortinget';

/** Partikortnavn i votering_tema → fulle navn for redaksjonell kildesjekk. */
const PARTY_ABBREV_TO_NAMES: ReadonlyArray<readonly [string, ...string[]]> = [
  ['Ap', 'Arbeiderpartiet'],
  ['A', 'Arbeiderpartiet'],
  ['H', 'Høyre'],
  ['FrP', 'Fremskrittspartiet'],
  ['Sp', 'Senterpartiet'],
  ['SV', 'Sosialistisk Venstreparti', 'Sosialistisk venstreparti'],
  ['R', 'Rødt'],
  ['V', 'Venstre'],
  ['MDG', 'Miljøpartiet De Grønne', 'Miljøpartiet de Grønne'],
  ['KrF', 'Kristelig Folkeparti'],
];

const FULL_PARTY_NAMES = [
  'Arbeiderpartiet',
  'Høyre',
  'Fremskrittspartiet',
  'Senterpartiet',
  'Sosialistisk Venstreparti',
  'Sosialistisk venstreparti',
  'Rødt',
  'Venstre',
  'Miljøpartiet De Grønne',
  'Miljøpartiet de Grønne',
  'Kristelig Folkeparti',
] as const;

const KOMITE_PHRASE_RE =
  /\b[a-zæøå\-]+(?:\s+og\s+[a-zæøå\-]+)?komiteen\b/giu;

function partyAbbrevRegex(abbrev: string): RegExp {
  if (abbrev.length === 1) {
    return new RegExp(`\\b${abbrev.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'iu');
  }
  return new RegExp(`\\b${abbrev.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'iu');
}

export function buildPartyAndInstitutionCorpusSupplement(corpusTexts: string[]): string {
  const joined = corpusTexts.filter(Boolean).join('\n');
  if (!joined.trim()) return '';
  const lines = new Set<string>();

  for (const entry of PARTY_ABBREV_TO_NAMES) {
    const [abbrev, ...names] = entry;
    if (partyAbbrevRegex(abbrev).test(joined)) {
      for (const name of names) lines.add(name);
    }
  }

  for (const name of FULL_PARTY_NAMES) {
    if (joined.toLowerCase().includes(name.toLowerCase())) {
      lines.add(name);
    }
  }

  for (const match of joined.matchAll(KOMITE_PHRASE_RE)) {
    const phrase = match[0]?.trim();
    if (phrase && phrase.length >= 8) lines.add(phrase);
  }

  return [...lines].join('\n');
}

export function komiteNameFromSakDetail(detail: StortingetSakDetail | null): string {
  if (!detail) return '';
  const raw = detail.komite;
  if (typeof raw === 'string') return raw.trim();
  return raw?.navn?.trim() ?? '';
}

export function buildVoteringVerificationSupplement(args: {
  voteringCorpusTexts: string[];
  sakDetail?: StortingetSakDetail | null;
}): string {
  const parts = [
    buildPartyAndInstitutionCorpusSupplement(args.voteringCorpusTexts),
    komiteNameFromSakDetail(args.sakDetail ?? null),
  ].filter(Boolean);
  return parts.join('\n');
}