import type { LegalSearchHints } from '@/lib/admin/research/sakssok/local-ai';
import { meaningfulQueryTerms } from '@/lib/admin/research/sakssok/query-terms';

const TOKEN_TO_ENGLISH: Record<string, string> = {
  selvkjørende: 'automated driving',
  autonom: 'autonomous',
  autonome: 'autonomous',
  autonomt: 'autonomous',
  kjøretøy: 'motor vehicle',
  bil: 'motor vehicle',
  biler: 'motor vehicle',
  kjøring: 'driving',
  godkjenning: 'type approval',
  fossil: 'fossil fuel',
  reklame: 'advertising',
  pensjon: 'pension',
  pensjonsalder: 'retirement age',
  aldersgrense: 'age limit',
};

export function buildEurLexFallbackQuery(
  problemStatement: string,
  hints: LegalSearchHints,
): string | null {
  const fromHints = [...new Set(hints.englishTerms.map((t) => t.trim().toLowerCase()))].filter(
    (t) => t.length >= 3 && t.length <= 48,
  );
  if (fromHints.length > 0) {
    return fromHints.slice(0, 3).join(' ');
  }

  const tokens = meaningfulQueryTerms(problemStatement);
  const en: string[] = [];
  for (const token of tokens) {
    const phrase = TOKEN_TO_ENGLISH[token];
    if (phrase) en.push(phrase);
  }
  if (en.length === 0) return null;
  return [...new Set(en)].slice(0, 3).join(' ');
}