/**
 * Fjern modellnavn og parenteser med modellnavn fra brukervendt tekst (visning only).
 * Database og admin viser fortsatt rå modellfelter.
 */
const MODELISH_IN_PARENS =
  /\(\s*[^()]*(?:gemma|qwen|llama|mistral|phi|gpt-|claude|deepseek|ollama|research-topic|answer-llm|nomic)[^()]*\)/gi;

const TRAILING_MODEL_CLAUSE =
  /\s*[,–—-]?\s*\b(?:gemma|qwen|llama|mistral|phi\d?|gpt-|claude|deepseek)[\w.:+-]*\s*$/gi;

export const BLOG_AI_ASSISTED_AUTHOR_NOTE =
  'Utkast laget med AI-støtte, gjennomgått og godkjent av redaksjonen.';

/** @param isAdmin when true, returns input unchanged (admin may see model names). */
export function stripModelNamesFromPublicDisplayText(
  text: string | null | undefined,
  options?: { isAdmin?: boolean },
): string {
  if (options?.isAdmin) {
    return typeof text === 'string' ? text : '';
  }
  if (!text) return '';
  let out = text;
  let prev = '';
  while (prev !== out) {
    prev = out;
    out = out.replace(MODELISH_IN_PARENS, '');
  }
  out = out.replace(TRAILING_MODEL_CLAUSE, '');
  out = out.replace(/\s+([,.;])/g, '$1');
  out = out.replace(/\s{2,}/g, ' ');
  return out.trim();
}