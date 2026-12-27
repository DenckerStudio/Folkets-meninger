import { SOME_MOTOR_POLITICIAN_SURNAME_SET } from '@/lib/admin/publishing-studio/some-motor/politician-surnames';

const URL_RE = /https?:\/\/\S+/gi;
const ISO_DATE_RE =
  /\b(19|20)\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/g;

const ORG_PHRASE_BLOCKLIST = new Set(
  [
    'folkets meninger',
    'stortinget',
    'nrk debatten',
    'folketinget',
  ].map((s) => s.toLowerCase()),
);

const PERSON_NAME_RE = /\b([A-ZÆØÅ][a-zæøåé]+(?:\s+[A-ZÆØÅ][a-zæøåé]+){1,3})\b/g;

const SINGLE_CAPITALIZED_WORD_RE = /\b([A-ZÆØÅ][a-zæøåé]{2,})\b/g;

/** Heltall og desimaltall (norsk format), uten prosentkrav. */
const NUMBER_TOKEN_RE =
  /\b\d{1,3}(?:[.\s]\d{3})+(?:,\d+)?\b|\b\d+(?:,\d+)?\b|\b\d+\b/g;

export function stripUrlsFromText(text: string): string {
  return text.replace(URL_RE, ' ');
}

function stripIsoDatesFromText(text: string): string {
  return text.replace(ISO_DATE_RE, ' ');
}

export function normalizeNumberKey(token: string): string | null {
  let raw = token.trim().replace(/%/g, '').replace(/\s+/g, '');
  if (!raw) return null;
  raw = raw.replace(/\./g, '');
  if (raw.includes(',')) {
    const [whole, frac] = raw.split(',', 2);
    if (frac && /^\d+$/.test(frac)) {
      raw = `${whole}.${frac}`;
    } else {
      raw = whole ?? raw;
    }
  }
  if (!/^\d+(\.\d+)?$/.test(raw)) return null;
  const asNumber = Number.parseFloat(raw);
  if (!Number.isFinite(asNumber)) return null;
  if (Number.isInteger(asNumber)) return String(asNumber);
  return String(asNumber);
}

export function extractPersonNamesFromPostText(text: string): string[] {
  const names = new Set<string>();
  for (const match of text.matchAll(PERSON_NAME_RE)) {
    const candidate = match[1]?.trim() ?? '';
    if (candidate.length < 5) continue;
    if (ORG_PHRASE_BLOCKLIST.has(candidate.toLowerCase())) continue;
    if (/^#/.test(candidate)) continue;
    names.add(candidate);
  }
  return [...names];
}

export function extractKnownPoliticianSurnamesFromPostText(text: string): string[] {
  const found: string[] = [];
  for (const match of text.matchAll(SINGLE_CAPITALIZED_WORD_RE)) {
    const word = match[1]?.trim() ?? '';
    if (!word || word.length < 3) continue;
    if (SOME_MOTOR_POLITICIAN_SURNAME_SET.has(word.toLowerCase())) {
      found.push(word);
    }
  }
  return [...new Set(found)];
}

export function extractNumericTokensFromPostText(text: string): string[] {
  const scan = stripIsoDatesFromText(stripUrlsFromText(text));
  const tokens = new Set<string>();
  for (const match of scan.matchAll(NUMBER_TOKEN_RE)) {
    const raw = match[0]?.trim() ?? '';
    if (!raw) continue;
    const key = normalizeNumberKey(raw);
    if (key == null) continue;
    tokens.add(raw);
  }
  return [...tokens];
}

export function buildCorpusNumberKeys(corpus: string): Set<string> {
  const keys = new Set<string>();
  const scan = stripIsoDatesFromText(stripUrlsFromText(corpus));
  for (const match of scan.matchAll(NUMBER_TOKEN_RE)) {
    const raw = match[0]?.trim() ?? '';
    const key = normalizeNumberKey(raw);
    if (key != null) keys.add(key);
  }
  return keys;
}

export function numericTokenSupportedByCorpus(token: string, corpus: string): boolean {
  const key = normalizeNumberKey(token);
  if (key == null) return true;
  const corpusKeys = buildCorpusNumberKeys(corpus);
  return corpusKeys.has(key);
}

export function surnameSupportedByCorpus(surname: string, corpus: string): boolean {
  const lower = corpus.toLowerCase();
  const needle = surname.trim().toLowerCase();
  if (!needle) return true;
  return lower.includes(needle);
}