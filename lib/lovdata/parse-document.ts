import { extractEuCelexFromLovdataHtml } from '@/lib/eurlex/eea-celex';
import { lovdataMeiliDocumentId, lovdataParagraphPublicUrl } from '@/lib/lovdata/meili-document-id';

export type LovdataParagraphDoc = {
  id: string;
  dokid: string;
  document_id: string;
  lovdata_url: string;
  title: string;
  ministry: string | null;
  date_in_force: string | null;
  last_change_in_force: string | null;
  eos_references: string[];
  paragraph: string;
  /** Human-readable label (e.g. «Artikkel 8»); anchor id stays in `paragraph` / URL. */
  paragraph_display: string;
  excerpt: string;
  chapter_heading: string;
  section_heading: string;
  paragraph_heading: string;
  archive_kind: 'lov' | 'forskrift';
};

function readDd(html: string, className: string): string | null {
  const re = new RegExp(
    `<dd[^>]*class=["']${className}["'][^>]*>([\\s\\S]*?)</dd>`,
    'i',
  );
  const match = html.match(re);
  if (!match?.[1]) return null;
  return stripHtml(match[1]).trim() || null;
}

function stripHtml(fragment: string): string {
  return fragment
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function readAttr(tag: string, name: string): string | null {
  const re = new RegExp(`${name}=["']([^"']+)["']`, 'i');
  return tag.match(re)?.[1]?.trim() ?? null;
}

function readRefId(html: string): string | null {
  const fromDd = readDd(html, 'refid');
  if (fromDd) return fromDd;
  const match = html.match(/data-lovdata-URL=["']([^"']+)["']/i);
  return match?.[1]?.trim() ?? null;
}

function normalizeDokid(
  raw: string | null,
  archiveKind: 'lov' | 'forskrift',
): string | null {
  if (!raw?.trim()) return null;
  const value = raw.trim().replace(/^\/+/, '');
  if (/^(NL|SF|DEL|INS|STV)\//i.test(value)) return value;
  if (/^(lov|forskrift|del|ins|stv)\//i.test(value)) {
    const head = value.split('/')[0]?.toLowerCase();
    if (head === 'lov') return `NL/${value}`;
    if (head === 'forskrift') return `SF/${value}`;
    if (head === 'del') return `DEL/${value.slice('del/'.length)}`;
    if (head === 'ins') return `INS/${value.slice('ins/'.length)}`;
    if (head === 'stv') return `STV/${value.slice('stv/'.length)}`;
  }
  return archiveKind === 'lov' ? `NL/${value}` : `SF/${value}`;
}

function readDokid(html: string, archiveKind: 'lov' | 'forskrift'): string | null {
  const mainMatch = html.match(
    /<main[^>]*data-lovdata-URL=["']([^"']+)["']/i,
  );
  if (mainMatch?.[1]) return normalizeDokid(mainMatch[1], archiveKind);
  return normalizeDokid(readRefId(html), archiveKind);
}

function readDocumentLanguage(html: string): string {
  const lang =
    html.match(/<html[^>]*\slang=["']([^"']+)["']/i)?.[1] ??
    html.match(/<html[^>]*\sxml:lang=["']([^"']+)["']/i)?.[1] ??
    '';
  return lang.trim().toLowerCase();
}

function readEosReferences(html: string, dokid: string | null): string[] {
  const refs: string[] = [];
  const eeaMatches = html.matchAll(/\bEØS[\s\S]{0,120}?\b(20\d{2}\/\d+)\b/gi);
  for (const m of eeaMatches) {
    if (m[0]) refs.push(stripHtml(m[0]));
  }
  for (const celex of extractEuCelexFromLovdataHtml(html)) {
    refs.push(celex);
  }
  const eli = readDd(html, 'eli');
  if (eli && dokid && eli.replace(/^\/+/, '') !== dokid.replace(/^\/+/, '')) {
    refs.push(eli);
  }
  return [...new Set(refs)];
}

export function parseLovdataHtmlDocument(
  html: string,
  archiveKind: 'lov' | 'forskrift',
): Omit<
  LovdataParagraphDoc,
  | 'id'
  | 'paragraph'
  | 'paragraph_display'
  | 'excerpt'
  | 'chapter_heading'
  | 'section_heading'
  | 'paragraph_heading'
> | null {
  const dokid = readDokid(html, archiveKind);
  const title =
    readDd(html, 'title') ??
    readDd(html, 'titleShort') ??
    stripHtml(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? '');
  if (!dokid || !title) return null;

  return {
    dokid,
    document_id: dokid,
    lovdata_url: lovdataParagraphPublicUrl(dokid, ''),
    title,
    ministry: readDd(html, 'ministry'),
    date_in_force: readDd(html, 'dateInForce'),
    last_change_in_force: readDd(html, 'lastChangeInForce'),
    eos_references: readEosReferences(html, dokid),
    archive_kind: archiveKind,
  };
}

export function normalizeParagraphLabel(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\.$/, '')
    .trim();
}

/** Audit-only: §-only labels with 4+ digits were often old ordinal fallbacks (not §100). */
export function isSuspectOrdinalParagraphLabel(label: string): boolean {
  const trimmed = label.trim();
  return /^§\d{4,}$/.test(trimmed) && !trimmed.includes('-');
}

/** Visible citation text for UI; anchor label stays in `paragraph` for URLs and ids. */
export function formatParagraphDisplayLabel(anchorLabel: string, block: string): string {
  const visibleSpan = block
    .match(/class=["']legalArticleValue["'][^>]*>\s*([^<]+)/i)?.[1]
    ?.trim();
  if (visibleSpan && /§|Artikkel|Art\.|Bilag|Vedlegg/i.test(visibleSpan)) {
    return normalizeParagraphLabel(visibleSpan);
  }

  const headerHtml = block.match(
    /class=["']legalArticleHeader["'][^>]*>([\s\S]*?)<\/h[1-6]>/i,
  )?.[1];
  if (headerHtml) {
    const headerText = stripHtml(headerHtml);
    const artikkel = headerText.match(/Artikkel\s*\d+[a-z]?/i)?.[0];
    if (artikkel) return normalizeParagraphLabel(artikkel);
    const art = headerText.match(/Art\.?\s*\d+[a-z]?/i)?.[0];
    if (art) return normalizeParagraphLabel(art);
    const section = headerText.match(
      /§\s*[\dIVXLC]+(?:\s*[-–]\s*[\da-z]+)?(?:\s+[a-z])?/i,
    )?.[0];
    if (section) return normalizeParagraphLabel(section);
  }

  if (anchorLabel) return normalizeParagraphLabel(anchorLabel);
  return '';
}

/** Read the official paragraph/article label from Lovdata XML — never invent from position. */
export function extractLegalArticleLabel(openTag: string, block: string): string {
  const dataName = readAttr(openTag, 'data-name');
  if (dataName) return normalizeParagraphLabel(dataName);

  const relativeUrl = readAttr(openTag, 'data-lovdata-URL');
  if (relativeUrl) {
    const slash = relativeUrl.lastIndexOf('/');
    if (slash >= 0 && slash < relativeUrl.length - 1) {
      return normalizeParagraphLabel(relativeUrl.slice(slash + 1));
    }
  }

  const valueMatch = block.match(/class=["']legalArticleValue["'][^>]*>\s*([^<]+)/i);
  if (valueMatch?.[1]) {
    return normalizeParagraphLabel(valueMatch[1]);
  }

  const plainText = stripHtml(block);
  const lead = plainText.match(
    /^(§\s*[\dIVXLC]+(?:\s*[-–]\s*[\da-z]+)?(?:\s+[a-z])?|Art\.?\s*\d+[a-z]?|Bilag\s+\d+|Vedlegg\s+\d+)/i,
  );
  if (lead?.[1]) return normalizeParagraphLabel(lead[1]);

  return '';
}

/** True when a stored paragraph_heading should fail archive QA (leading punctuation only). */
export function paragraphHeadingStartsWithPunctuation(heading: string): boolean {
  const t = heading.trim();
  if (!t) return false;
  return /^[.\s,:;!?–\-—]/u.test(t);
}

function normalizeParagraphHeadingRemainder(text: string): string {
  let t = text.trim();
  t = t.replace(/^§\s*[\dIVXLC]+(?:\s*[-–]\s*[\da-z]+)?(?:\s+[a-z])?\s*\.?\s*/i, '').trim();
  t = t.replace(/^[a-z]\s*\.?\s*/i, '').trim();
  t = t.replace(/^[.\s,:;!?–\-—]+/u, '').trim();
  if (!t || /^[.\s,:;!?–\-—]+$/u.test(t)) return '';
  return t.slice(0, 240);
}

function extractParagraphHeading(block: string, _paragraphLabel: string): string {
  const headerMatch = block.match(
    /class=["']legalArticleHeader["'][^>]*>([\s\S]*?)<\/h[1-6]>/i,
  );
  if (!headerMatch?.[1]) return '';
  const raw = headerMatch[1];
  const withoutValue = raw.replace(
    /<span[^>]*class=["'][^"']*legalArticleValue[^"']*["'][^>]*>[\s\S]*?<\/span>/gi,
    '',
  );
  return normalizeParagraphHeadingRemainder(stripHtml(withoutValue));
}

function headingBeforeIndex(html: string, startIndex: number, classMarker: string): string {
  const slice = html.slice(Math.max(0, startIndex - 12_000), startIndex);
  const re = new RegExp(
    `<h[1-6][^>]*class=["'][^"']*${classMarker}[^"']*["'][^>]*>([\\s\\S]*?)<\\/h[1-6]>`,
    'gi',
  );
  let last = '';
  for (const match of slice.matchAll(re)) {
    const text = stripHtml(match[1] ?? '');
    if (text.length >= 3) last = text;
  }
  return last.slice(0, 320);
}

function sectionHeadingBefore(html: string, startIndex: number): string {
  for (const marker of ['legalSectionHeader', 'sectionHeader', 'legalPartHeader', 'partHeader']) {
    const found = headingBeforeIndex(html, startIndex, marker);
    if (found) return found;
  }
  return '';
}

function chapterHeadingBefore(html: string, startIndex: number): string {
  const fromClass = headingBeforeIndex(html, startIndex, 'legalChapterHeader');
  if (fromClass) return fromClass;
  const slice = html.slice(Math.max(0, startIndex - 12_000), startIndex);
  const kap = [...slice.matchAll(/<h[1-6][^>]*>([^<]*Kapittel[^<]{0,200})/gi)];
  return kap.length ? stripHtml(kap[kap.length - 1]![1] ?? '').slice(0, 320) : '';
}

function findTopLevelLegalArticles(
  html: string,
): Array<{
  block: string;
  openTag: string;
  startIndex: number;
    paragraph: string;
    paragraph_display: string;
    chapter_heading: string;
    section_heading: string;
    paragraph_heading: string;
    paragraphUrlPath: string | null;
}> {
  const results: Array<{
    block: string;
    openTag: string;
    startIndex: number;
    paragraph: string;
    paragraph_display: string;
    chapter_heading: string;
    section_heading: string;
    paragraph_heading: string;
    paragraphUrlPath: string | null;
  }> = [];
  const openNeedle = '<article';
  const marker = 'legalArticle';
  let index = 0;
  while (index < html.length) {
    const start = html.indexOf(openNeedle, index);
    if (start < 0) break;
    const tagEnd = html.indexOf('>', start);
    if (tagEnd < 0) break;
    const openTag = html.slice(start, tagEnd + 1);
    if (!openTag.includes(marker)) {
      index = tagEnd + 1;
      continue;
    }
    let depth = 1;
    let pos = tagEnd + 1;
    let end = -1;
    while (pos < html.length) {
      const nextOpen = html.indexOf(openNeedle, pos);
      const nextClose = html.indexOf('</article>', pos);
      if (nextClose < 0) break;
      if (nextOpen >= 0 && nextOpen < nextClose) {
        depth += 1;
        pos = nextOpen + openNeedle.length;
        continue;
      }
      depth -= 1;
      pos = nextClose + '</article>'.length;
      if (depth === 0) {
        end = pos;
        break;
      }
    }
    if (end < 0) break;
    const block = html.slice(start, end);
    const paragraph = extractLegalArticleLabel(openTag, block);
    const chapter_heading = chapterHeadingBefore(html, start);
    const section_heading = sectionHeadingBefore(html, start);
    const paragraph_display = formatParagraphDisplayLabel(paragraph, block);
    const paragraph_heading = paragraph ? extractParagraphHeading(block, paragraph) : '';
    const paragraphUrlPath = readAttr(openTag, 'data-lovdata-URL');
    results.push({
      block,
      openTag,
      startIndex: start,
      paragraph,
      paragraph_display,
      chapter_heading,
      section_heading,
      paragraph_heading,
      paragraphUrlPath,
    });
    index = end;
  }
  return results;
}

export function extractLovdataParagraphs(
  html: string,
  meta: Omit<
    LovdataParagraphDoc,
    | 'id'
    | 'paragraph'
    | 'paragraph_display'
    | 'excerpt'
    | 'chapter_heading'
    | 'section_heading'
    | 'paragraph_heading'
  >,
): LovdataParagraphDoc[] {
  const lang = readDocumentLanguage(html);
  const variantKey = lang || meta.dokid;
  const articles = findTopLevelLegalArticles(html);
  const docs: LovdataParagraphDoc[] = [];
  let ordinal = 0;
  for (const {
    block,
    paragraph,
    paragraph_display,
    chapter_heading,
    section_heading,
    paragraph_heading,
    paragraphUrlPath,
  } of articles) {
    const excerpt = stripHtml(block).slice(0, 1200);
    if (!excerpt) continue;
    ordinal += 1;
    const paragraphLabel = paragraph;
    const lovdata_url = paragraphLabel
      ? lovdataParagraphPublicUrl(meta.dokid, paragraphLabel, paragraphUrlPath)
      : lovdataParagraphPublicUrl(meta.dokid, '', paragraphUrlPath);
    docs.push({
      ...meta,
      id: lovdataMeiliDocumentId(
        meta.dokid,
        paragraphLabel || `body-${ordinal}`,
        `${variantKey}#${ordinal}`,
      ),
      paragraph: paragraphLabel,
      paragraph_display: paragraph_display || paragraphLabel,
      excerpt,
      chapter_heading,
      section_heading,
      paragraph_heading,
      lovdata_url,
    });
  }
  if (docs.length === 0) {
    const excerpt = stripHtml(html).slice(0, 1200);
    if (excerpt) {
      docs.push({
        ...meta,
        id: lovdataMeiliDocumentId(meta.dokid, 'innledning', `${variantKey}#0`),
        paragraph: 'innledning',
        paragraph_display: 'innledning',
        excerpt,
        chapter_heading: '',
        section_heading: '',
        paragraph_heading: '',
        lovdata_url: lovdataParagraphPublicUrl(meta.dokid, 'innledning'),
      });
    }
  }
  return docs;
}

export type LovdataParseLabelAudit = {
  paragraphs: number;
  emptyLabels: number;
  suspectOrdinalLabels: number;
};

/** Audit labels after parsing both archives (no ordinal fallbacks). */
export function auditLovdataParagraphLabels(docs: LovdataParagraphDoc[]): LovdataParseLabelAudit {
  let emptyLabels = 0;
  let suspectOrdinalLabels = 0;
  for (const doc of docs) {
    if (!doc.paragraph || doc.paragraph === 'innledning') {
      if (doc.paragraph !== 'innledning') emptyLabels += 1;
      continue;
    }
    if (isSuspectOrdinalParagraphLabel(doc.paragraph)) suspectOrdinalLabels += 1;
  }
  return {
    paragraphs: docs.length,
    emptyLabels,
    suspectOrdinalLabels,
  };
}

export type LovdataParseHeadingAudit = {
  paragraphs: number;
  nonemptyHeadings: number;
  leadingPunctuationHeadings: number;
  dotOnlyHeadings: number;
};

export function auditLovdataParagraphHeadings(docs: LovdataParagraphDoc[]): LovdataParseHeadingAudit {
  let nonemptyHeadings = 0;
  let leadingPunctuationHeadings = 0;
  let dotOnlyHeadings = 0;
  for (const doc of docs) {
    const h = doc.paragraph_heading?.trim() ?? '';
    if (!h) continue;
    nonemptyHeadings += 1;
    if (h === '.') dotOnlyHeadings += 1;
    if (paragraphHeadingStartsWithPunctuation(h)) leadingPunctuationHeadings += 1;
  }
  return {
    paragraphs: docs.length,
    nonemptyHeadings,
    leadingPunctuationHeadings,
    dotOnlyHeadings,
  };
}