import { containsRelativeTimeWords } from '@/lib/admin/ord-vs-handling/text-guard';
import { textContainsRedaksjonsmerknad } from '@/lib/admin/publishing-studio/some-motor/redaksjonsmerknad';
import { isPublishingReadySomeBody } from '@/lib/admin/publishing-studio/some-motor/text-complete';

const META_LINE_RE =
  /^(innsikt fra trafikk|innsikt fra søk|artikkel \(utdrag\)|bloggtittel:|ingress:|kilder:|hva foreslås|status i komiteen|berørte parter|se høringen|\*\*|#{1,6}\s)/i;

export const INTERNAL_PHRASE_RE =
  /\b(per \d{1,2}\.\s*(?:januar|februar|mars|april|mai|juni|juli|august|september|oktober|november|desember)\s+\d{4}\s+har ikke komiteen|foreligger ikke komiteens innstilling|komiteens vurdering er derfor ikke kjent|foreligger (?:derfor )?ingen komitevurdering|under behandling i komiteen som behandler saken)\b/i;

const FRAGMENT_RE = /^\d{1,2}\.\d{2}\.?$/;
const PAREN_SOURCE_RE = /^\([^)]{3,80}\)\.?$/;
const DOC_LABEL_RE = /^\d+\s+L\s*\([^)]+\)\.?$/i;
const HEADINGISH_RE = /^[A-ZÆØÅ][^.!?]{0,60}:$/;

export function isSentenceUsableForThread(sentence: string): boolean {
  const s = sentence.replace(/\s+/g, ' ').trim();
  if (s.length < 25) return false;
  if (META_LINE_RE.test(s)) return false;
  if (INTERNAL_PHRASE_RE.test(s)) return false;
  if (textContainsRedaksjonsmerknad(s)) return false;
  if (containsRelativeTimeWords(s)) return false;
  if (FRAGMENT_RE.test(s)) return false;
  if (PAREN_SOURCE_RE.test(s)) return false;
  if (DOC_LABEL_RE.test(s)) return false;
  if (/\([^)]{0,40}\.(no|com)\)\s*\.?$/i.test(s)) return false;
  if (HEADINGISH_RE.test(s)) return false;
  if (/^---/.test(s)) return false;
  if (!isPublishingReadySomeBody(s)) return false;
  return true;
}

export function stripMarkdownNoiseForThread(markdown: string): string {
  let text = markdown;
  text = text.replace(/```[\s\S]*?```/g, ' ');
  text = text.replace(/`[^`]*`/g, ' ');
  text = text.replace(/^#{1,6}\s+.*$/gm, ' ');
  text = text.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ');
  text = text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
  text = text.replace(/\*\*[^*]+\*\*/g, ' ');
  text = text.replace(/^>\s.*/gm, ' ');
  text = text.replace(/^kilder?:.*$/gim, ' ');
  text = text.replace(/^---+$/gm, ' ');
  return text.replace(/\s+/g, ' ').trim();
}