import { lovdataMeiliDocumentId, lovdataPublicUrl } from '@/lib/lovdata/meili-document-id';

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
  excerpt: string;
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
  if (/^(NL|SF)\//i.test(value)) return value;
  if (value.startsWith('lov/') || value.startsWith('forskrift/')) {
    const prefix = archiveKind === 'lov' ? 'NL' : 'SF';
    return `${prefix}/${value}`;
  }
  return `${archiveKind === 'lov' ? 'NL' : 'SF'}/${value}`;
}

function readDokid(html: string, archiveKind: 'lov' | 'forskrift'): string | null {
  const mainMatch = html.match(
    /<main[^>]*data-lovdata-URL=["']([^"']+)["']/i,
  );
  if (mainMatch?.[1]) return normalizeDokid(mainMatch[1], archiveKind);
  return normalizeDokid(readRefId(html), archiveKind);
}

function readEosReferences(html: string): string[] {
  const eli = readDd(html, 'eli');
  const refs: string[] = [];
  if (eli) refs.push(eli);
  const eeaMatches = html.matchAll(/\bEØS[\s\S]{0,120}?\b(20\d{2}\/\d+)\b/gi);
  for (const m of eeaMatches) {
    if (m[0]) refs.push(stripHtml(m[0]));
  }
  const celexMatches = html.matchAll(/\b3\d{4}[RL]\d{4}\b/g);
  for (const m of celexMatches) {
    if (m[0]) refs.push(m[0]);
  }
  return [...new Set(refs)];
}

export function parseLovdataHtmlDocument(
  html: string,
  archiveKind: 'lov' | 'forskrift',
): Omit<LovdataParagraphDoc, 'id' | 'paragraph' | 'excerpt'> | null {
  const dokid = readDokid(html, archiveKind);
  const title =
    readDd(html, 'title') ??
    readDd(html, 'titleShort') ??
    stripHtml(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? '');
  if (!dokid || !title) return null;

  return {
    dokid,
    document_id: dokid,
    lovdata_url: lovdataPublicUrl(dokid),
    title,
    ministry: readDd(html, 'ministry'),
    date_in_force: readDd(html, 'dateInForce'),
    last_change_in_force: readDd(html, 'lastChangeInForce'),
    eos_references: readEosReferences(html),
    archive_kind: archiveKind,
  };
}

function findTopLevelLegalArticles(html: string): Array<{ block: string; paragraph: string }> {
  const results: Array<{ block: string; paragraph: string }> = [];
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
    const paragraphMatch = block.match(/legalArticleValue["']>\s*([^<]+)/i);
    const paragraph = paragraphMatch?.[1]?.trim().replace(/\.$/, '') || `§${results.length + 1}`;
    results.push({ block, paragraph });
    index = end;
  }
  return results;
}

export function extractLovdataParagraphs(
  html: string,
  meta: Omit<LovdataParagraphDoc, 'id' | 'paragraph' | 'excerpt'>,
): LovdataParagraphDoc[] {
  const articles = findTopLevelLegalArticles(html);
  const docs: LovdataParagraphDoc[] = [];
  for (const { block, paragraph } of articles) {
    const excerpt = stripHtml(block).slice(0, 1200);
    if (!excerpt) continue;
    docs.push({
      ...meta,
      id: lovdataMeiliDocumentId(meta.dokid, paragraph),
      paragraph,
      excerpt,
    });
  }
  if (docs.length === 0) {
    const excerpt = stripHtml(html).slice(0, 1200);
    if (excerpt) {
      docs.push({
        ...meta,
        id: lovdataMeiliDocumentId(meta.dokid, 'innledning'),
        paragraph: 'innledning',
        excerpt,
      });
    }
  }
  return docs;
}