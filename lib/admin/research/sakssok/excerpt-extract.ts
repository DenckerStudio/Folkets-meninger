import type { SakssokRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import { haystackContainsVariant } from '@/lib/admin/research/sakssok/norwegian-query';
import { scoreHaystackWithConcepts } from '@/lib/admin/research/sakssok/relevance-scoring';

const SENTENCE_SPLIT = /(?<=[.!?…])\s+(?=[A-ZÆØÅ«"])/;

const ARGUMENT_CUE =
  /(?<![\p{L}æøå])(?:bør|må|risiko|fare|fordel|ulempe|kritiser|støtt|motsett|trenger|bekymr|tryggere|farligere|argumenterer)(?![\p{L}æøå])|mener at|vil at|bør ikke|ikke akseptabelt|bør få|kritikere|motstanderne|advarer|frykter/iu;
const PURE_FACT_CUE =
  /\b(godkjenner|kunngjør|har vedtatt|melder at|opplyser at|bles godkjent)\b/i;

const HOLDER_PARTY =
  /\b(?:fra|i)\s+(Arbeiderpartiet|Høyre|Fremskrittspartiet|Senterpartiet|Sosialistisk Venstreparti|Rødt|Venstre|Kristelig Folkeparti|Miljøpartiet De Grønne|INP|Pasientfokus)\b/i;
const HOLDER_POLITICIAN =
  /\b((?:Statsråd|Stortingsrepresentant|Minister)\s+)?([A-ZÆØÅ][a-zæøå]+(?:-[A-ZÆØÅ][a-zæøå]+)?(?:\s+[A-ZÆØÅ][a-zæøå]+(?:-[A-ZÆØÅ][a-zæøå]+)?)+)\s*\(([A-Z]{1,4}|[A-ZÆØÅ][a-zæøå]+)\)/;

export function clipAtSentenceBoundary(text: string, maxLen: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxLen) return trimmed;
  const slice = trimmed.slice(0, maxLen);
  const punctEnd = Math.max(
    slice.lastIndexOf('. '),
    slice.lastIndexOf('! '),
    slice.lastIndexOf('? '),
    slice.lastIndexOf('.\n'),
  );
  if (punctEnd > maxLen * 0.42) {
    return slice.slice(0, punctEnd + 1).trim();
  }
  const lastSpace = slice.lastIndexOf(' ');
  if (lastSpace > maxLen * 0.55) {
    return `${slice.slice(0, lastSpace).trim()}…`;
  }
  return `${slice.trim()}…`;
}

function splitSentences(text: string): string[] {
  return text
  .split(SENTENCE_SPLIT)
    .map((s) => s.trim())
    .filter((s) => s.length >= 24);
}

function scoreSentence(sentence: string, profile: SakssokRelevanceProfile): number {
  const raw = scoreHaystackWithConcepts(
    sentence,
    profile.concepts,
    profile.documentFrequencies,
    profile.corpusSize,
  );
  return raw.score + raw.matchedDistinctive * 0.8;
}

export function extractRelevantExcerpt(
  sourceText: string,
  profile: SakssokRelevanceProfile,
  maxLen: number,
): string {
  const trimmed = sourceText.trim();
  if (!trimmed) return '';
  const sentences = splitSentences(trimmed);
  if (sentences.length === 0) {
    return clipAtSentenceBoundary(trimmed, maxLen);
  }
  let best = sentences[0]!;
  let bestScore = -1;
  for (const sentence of sentences) {
    const subjectDistinctive = profile.concepts.filter(
      (c) => c.distinctive && profile.subjectConceptIds.has(c.id),
    );
    const subjectHit =
      subjectDistinctive.length === 0 ||
      subjectDistinctive.some((c) =>
        c.variants.some((v) => haystackContainsVariant(sentence, v)),
      );
    if (!subjectHit) continue;
    const score = scoreSentence(sentence, profile);
    if (score > bestScore) {
      bestScore = score;
      best = sentence;
    }
  }
  if (bestScore < 0) {
    return clipAtSentenceBoundary(trimmed, maxLen);
  }
  return clipAtSentenceBoundary(best, maxLen);
}

export function looksLikeArgument(text: string): boolean {
  const t = text.trim();
  if (t.length < 30) return false;
  if (ARGUMENT_CUE.test(t)) return true;
  if (PURE_FACT_CUE.test(t) && !ARGUMENT_CUE.test(t)) return false;
  return false;
}

export function extractArgumentExcerpt(
  sourceText: string,
  profile: SakssokRelevanceProfile,
  maxLen: number,
): string | null {
  const sentences = splitSentences(sourceText.trim());
  let best: string | null = null;
  let bestScore = -1;
  for (const sentence of sentences) {
    if (!looksLikeArgument(sentence)) continue;
    const subjectDistinctive = profile.concepts.filter(
      (c) => c.distinctive && profile.subjectConceptIds.has(c.id),
    );
    const subjectHit =
      subjectDistinctive.length === 0 ||
      subjectDistinctive.some((c) =>
        c.variants.some((v) => haystackContainsVariant(sentence, v)),
      );
    if (!subjectHit) continue;
    const score = scoreSentence(sentence, profile);
    if (score > bestScore) {
      bestScore = score;
      best = sentence;
    }
  }
  if (!best) return null;
  return clipAtSentenceBoundary(best, maxLen);
}

export function extractPositionHolderLabel(text: string): string | null {
  const politican = text.match(HOLDER_POLITICIAN);
  if (politican?.[2]) {
    const name = [politican[1]?.trim(), politican[2].trim()].filter(Boolean).join(' ');
    const party = politican[3]?.trim();
    return party && party.length <= 12 ? `${name} (${party})` : name;
  }
  const party = text.match(HOLDER_PARTY);
  if (party?.[1]) return party[1].trim();
  const committee = text.match(/Komiteens medlemmer\s+fra\s+([^.]+)/i);
  if (committee?.[1]) return committee[1].trim().slice(0, 80);
  const disse = text.match(/Disse medlemmer\s+(.{0,40})/i);
  if (disse?.[0]) return 'Stortingsrepresentanter';
  return null;
}