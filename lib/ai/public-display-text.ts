/**
 * Fjern modellnavn og parenteser med modellnavn fra brukervendt tekst (visning only).
 * Database og admin viser fortsatt rå modellfelter.
 */
const MODELISH_IN_PARENS =
  /\(\s*[^()]*(?:gemma|qwen|llama|mistral|phi|gpt-?|claude|deepseek|ollama|research-topic|redaksjonsverktøy|answer-llm|nomic)[^()]*\)/gi;

const TRAILING_MODEL_CLAUSE =
  /\s*[,–—-]?\s*\b(?:gemma|qwen|llama|mistral|phi\d?|gpt-|claude|deepseek)[\w.:+-]*\s*$/gi;

const INLINE_MODEL_TOKEN =
  /\b(?:gemma[\w.:+-]*|qwen[\w.:+-]*|llama[\w.:+-]*|mistral[\w.:+-]*|phi\d?[\w.:+-]*|gpt-oss|gpt-[\w.:+-]+|claude[\w.:+-]*|deepseek[\w.:+-]*|research-topic-brief|redaksjonsverktøy|answer-llm|nomic-embed[\w.:+-]*)\b/gi;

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
  out = out.replace(INLINE_MODEL_TOKEN, '');
  // Horizontal whitespace only — preserve newlines for markdown body_md.
  out = out.replace(/[^\S\n]+([,.;])/g, '$1');
  out = out.replace(/\bmed[ \t]+og\b/gi, 'med');
  out = out.replace(/[^\S\n]+og[^\S\n]+(?=[,.;]|$)/gi, ' ');
  out = out.replace(/[^\S\n]{2,}/g, ' ');
  out = out.replace(/[^\S\n]{2,}/g, ' ');
  return out.trim();
}