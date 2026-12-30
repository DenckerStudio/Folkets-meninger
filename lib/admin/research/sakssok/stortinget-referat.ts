import { decodeHtmlEntities } from '@/lib/blog/post-update-document-ref';
import { exportIdFromPublicationUrl } from '@/lib/stortinget-publication-url';

const REFERAT_PATH = /\/Referater\//i;
const SPEAKER_LINE_RE =
  /(?:^|\n)(?:[A-ZÆØÅ][\wæøåÆØÅéè\- ]{1,55})\s+\((?:A|Ap|H|FrP|SV|Sp|V|R|MDG|KrF|RV|PF)\)(?:\s*\[\s*\d{1,2}:\d{2}(?::\d{2})?\s*\])?(?:\s*\([^)]{2,90}\))?\s*:/gmu;
const SPEAKER_LINE_ALT_RE =
  /(?:^|\n)\((?:A|Ap|H|FrP|SV|Sp|V|R|MDG|KrF|RV|PF)\)\s+[A-ZÆØÅ][\wæøåÆØÅéè\- ]{1,55}(?:\s*\[\s*\d{1,2}:\d{2}(?::\d{2})?\s*\])?(?:\s*\([^)]{2,90}\))?\s*:/gmu;

export function isStortingetReferatPublication(url: string, text?: string): boolean {
  const id = exportIdFromPublicationUrl(url);
  if (id?.toLowerCase().startsWith('refs-')) return true;
  if (REFERAT_PATH.test(url)) return true;
  if (text) {
    const norm = decodeHtmlEntities(text).toLowerCase();
    if (norm.includes('stortingsreferat') && norm.includes('referat fra stortingets')) return true;
  }
  return false;
}

function agendaOnlyLine(line: string): boolean {
  const t = line.trim();
  if (!t) return true;
  if (/^(representantforslag|innstilling|grunnlovsforslag)\s+fra\b/iu.test(t)) return true;
  if (/^dokument\s*8\b/iu.test(t)) return true;
  if (/^sak\s*(nr\.?|nummer)\s*\d+/iu.test(t)) return true;
  if (/^innstillingsforslag\b/iu.test(t)) return true;
  if (t.length < 100 && /^om\s+\S/iu.test(t)) return true;
  return false;
}

/** Hopp over lang agenda/talerliste før første faktiske debatttale. */
export function referatDebateStartOffset(text: string): number {
  const markers: number[] = [];
  for (const re of [SPEAKER_LINE_RE, SPEAKER_LINE_ALT_RE]) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      if (typeof m.index === 'number') markers.push(m.index);
    }
  }
  if (markers.length > 0) {
    const first = Math.min(...markers);
    if (first >= 1_200) return first;
    return 0;
  }
  const debattIdx = text.toLowerCase().search(/\bdebatt\b/u);
  if (debattIdx >= 800) return debattIdx;
  const talerIdx = text.toLowerCase().indexOf('taler:');
  if (talerIdx >= 0 && talerIdx < 8_000) {
    const after = text.slice(talerIdx);
    for (const re of [SPEAKER_LINE_RE, SPEAKER_LINE_ALT_RE]) {
      re.lastIndex = 0;
      const m = re.exec(after);
      if (m && typeof m.index === 'number' && m.index > 0) {
        const abs = talerIdx + m.index;
        if (abs >= 1_200) return abs;
      }
    }
  }
  return 0;
}

function collectSpeechSpans(text: string): string[] {
  const spans: string[] = [];
  const markers: number[] = [];
  for (const re of [SPEAKER_LINE_RE, SPEAKER_LINE_ALT_RE]) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      if (typeof m.index === 'number') markers.push(m.index);
    }
  }
  if (markers.length === 0) return [];
  const unique = [...new Set(markers)].sort((a, b) => a - b);
  for (let i = 0; i < unique.length; i += 1) {
    const start = unique[i]!;
    const end = unique[i + 1] ?? text.length;
    const chunk = text.slice(start, end).trim();
    if (chunk.length >= 35) spans.push(chunk);
  }
  return spans;
}

/**
 * Bruk bare debatttaler fra referat — dropp agenda/listelinjer med innstillinger og forslag.
 */
export function extractStortingetReferatDebateText(rawText: string): {
  text: string;
  hasDebate: boolean;
  debateChars: number;
} {
  const normalized = decodeHtmlEntities(rawText).replace(/\r\n/g, '\n');
  const text = normalized.slice(referatDebateStartOffset(normalized));
  const speechSpans = collectSpeechSpans(text);
  let debate = speechSpans.join('\n\n').trim();

  if (debate.length < 600) {
    const debattIdx = text.toLowerCase().indexOf('debatt');
    const tail = debattIdx >= 0 ? text.slice(debattIdx) : text;
    const lines = tail.split('\n');
    const kept: string[] = [];
  for (const line of lines) {
      if (agendaOnlyLine(line)) continue;
      if (/^(taler|votering|vedtak)\b/iu.test(line.trim())) continue;
      kept.push(line);
    }
    const joined = kept.join('\n').trim();
    if (joined.length > debate.length) debate = joined;
  }

  debate = debate
    .split('\n')
    .filter((line) => !agendaOnlyLine(line))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return {
    text: debate.slice(0, 80_000),
    hasDebate: speechSpans.length > 0 || debate.length >= 400,
    debateChars: debate.length,
  };
}

export function prepareStortingetReferatSourceText(
  url: string,
  rawText: string,
): { text: string; unreadable: boolean; note?: string } {
  if (!isStortingetReferatPublication(url, rawText)) {
    return { text: rawText, unreadable: false };
  }
  const { text, hasDebate, debateChars } = extractStortingetReferatDebateText(rawText);
  if (!hasDebate || debateChars < 800) {
    return {
      text: rawText.slice(0, 80_000),
      unreadable: true,
      note:
        'Stortingsreferat uten uttrekkbare debatttaler — bruk tilknyttet innstilling eller representantforslag',
    };
  }
  return { text, unreadable: false };
}