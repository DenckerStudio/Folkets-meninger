import { stripMarkdownForWordCount } from '@/lib/blog/validate-editorial-blog-draft';
import { TTS_MAX_PLAIN_CHARACTERS } from '@/lib/tts/config';

const HTML_ENTITY_MAP: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': ' og ',
  '&lt;': '',
  '&gt;': '',
  '&quot;': '"',
  '&#39;': "'",
};

export function stripHtmlToPlainText(html: string): string {
  let text = html;
  for (const [entity, replacement] of Object.entries(HTML_ENTITY_MAP)) {
    text = text.replaceAll(entity, replacement);
  }
  text = text.replace(/<script[\s\S]*?<\/script>/gi, ' ');
  text = text.replace(/<style[\s\S]*?<\/style>/gi, ' ');
  text = text.replace(/<br\s*\/?>/gi, '\n');
  text = text.replace(/<\/p>/gi, '\n');
  text = text.replace(/<[^>]+>/g, ' ');
  return normalizeSpokenText(text);
}

export function markdownToSpokenPlainText(markdown: string): string {
  return normalizeSpokenText(stripMarkdownForWordCount(markdown));
}

export function normalizeSpokenText(raw: string): string {
  return raw
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();
}

export function buildSpokenScript(parts: Array<string | null | undefined>): string {
  const chunks = parts
    .map((part) => (typeof part === 'string' ? normalizeSpokenText(part) : ''))
    .filter(Boolean);
  const joined = chunks.join('. ');
  if (joined.length <= TTS_MAX_PLAIN_CHARACTERS) return joined;
  const trimmed = joined.slice(0, TTS_MAX_PLAIN_CHARACTERS);
  const lastSentence = trimmed.lastIndexOf('. ');
  if (lastSentence > TTS_MAX_PLAIN_CHARACTERS * 0.5) {
    return trimmed.slice(0, lastSentence + 1).trim();
  }
  return `${trimmed.trim()}…`;
}