import type { SakssokClaim } from '@/lib/admin/research/sakssok/schema';

const RELATIVE_TIME =
  /\b(i dag|i går|i morgen|denne uka|forrige uke|nylig|nettopp|snart|senere)\b/gi;

const DATE_ISO_RE = /\b(20\d{2}-\d{2}-\d{2})\b/g;
const DATE_NO_RE =
  /\b(\d{1,2})\.\s*(januar|februar|mars|april|mai|juni|juli|august|september|oktober|november|desember)\s*(20\d{2})\b/gi;
const DOC_ID_RE = /\b(LOV-\d{4}-\d{2}-\d{2}-\d+|lov\/\d{4}-\d{2}-\d{2}-\d+|FOR-\d{4}-\d{2}-\d{2}-\d+)\b/gi;
const PERSON_NAME_RE = /\b([A-ZÆØÅ][a-zæøå]+(?:\s+[A-ZÆØÅ][a-zæøå]+)+)\b/g;

function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKC')
    .replace(/\s+/g, ' ');
}

function extractTokensForVerification(text: string): string[] {
  const tokens: string[] = [];
  for (const match of text.matchAll(DATE_ISO_RE)) {
    if (match[1]) tokens.push(match[1]);
  }
  for (const match of text.matchAll(DATE_NO_RE)) {
    tokens.push(match[0].replace(/\s+/g, ' '));
  }
  for (const match of text.matchAll(DOC_ID_RE)) {
    if (match[0]) tokens.push(match[0].toLowerCase());
  }
  const numbers = text.match(/\b\d{1,4}\b/g);
  if (numbers) {
    for (const n of numbers) {
      if (n.length >= 2) tokens.push(n);
    }
  }
  return [...new Set(tokens)];
}

export type ClaimValidationResult = {
  verified: boolean;
  flag?: string;
};

export function validateClaimAgainstSourceText(
  claimText: string,
  sourceText: string,
): ClaimValidationResult {
  const claim = claimText.trim();
  if (!claim) return { verified: false, flag: 'tom_påstand' };
  if (RELATIVE_TIME.test(claim)) {
    RELATIVE_TIME.lastIndex = 0;
    return { verified: false, flag: 'relativ_tid' };
  }

  const hay = normalizeForMatch(sourceText);
  if (!hay.trim()) {
    return { verified: false, flag: 'mangler_kildetekst' };
  }

  const personNames: string[] = [];
  for (const match of claim.matchAll(PERSON_NAME_RE)) {
    if (match[1]) personNames.push(match[1]);
  }
  for (const name of personNames) {
    if (!hay.includes(normalizeForMatch(name))) {
      return { verified: false, flag: `person_navn_mangler:${name}` };
    }
  }

  const tokens = extractTokensForVerification(claim);
  if (tokens.length === 0) {
    const words = claim
      .split(/\s+/)
      .map((w) => w.toLowerCase())
      .filter((w) => w.length >= 5)
      .slice(0, 6);
    const hits = words.filter((w) => hay.includes(w));
    if (hits.length >= Math.min(3, words.length)) {
      return { verified: true };
    }
    return { verified: false, flag: 'svak_dekning' };
  }

  const missing = tokens.filter((t) => !hay.includes(normalizeForMatch(t)));
  if (missing.length > 0) {
    return { verified: false, flag: `mangler_i_kilde:${missing.slice(0, 3).join(',')}` };
  }
  return { verified: true };
}

export function applyClaimValidation(
  claim: Omit<SakssokClaim, 'verified' | 'flag'>,
  sourceText: string,
): SakssokClaim {
  const result = validateClaimAgainstSourceText(claim.text, sourceText);
  return {
    ...claim,
    verified: result.verified,
    ...(result.flag ? { flag: result.flag } : {}),
  };
}

export function dropOrFlagClaims(
  claims: SakssokClaim[],
  mode: 'drop' | 'flag',
): SakssokClaim[] {
  if (mode === 'flag') return claims;
  return claims.filter((c) => c.verified);
}