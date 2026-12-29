export type LovdataParagraphDoc = {
  id: string;
  document_id: string;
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

function readEosReferences(html: string): string[] {
  const eli = readDd(html, 'eli');
  const refs: string[] = [];
  if (eli) refs.push(eli);
  const eeaMatches = html.matchAll(/\bEØS[\s\S]{0,80}?\b(20\d{2}\/\d+)\b/gi);
  for (const m of eeaMatches) {
    if (m[0]) refs.push(stripHtml(m[0]));
  }
  return [...new Set(refs)];
}

export function parseLovdataHtmlDocument(
  html: string,
  archiveKind: 'lov' | 'forskrift',
): Omit<LovdataParagraphDoc, 'id' | 'paragraph' | 'excerpt'> | null {
  const documentId = readRefId(html);
  const title = readDd(html, 'title') ?? readDd(html, 'titleShort');
  if (!documentId || !title) return null;

  return {
    document_id: documentId,
    title,
    ministry: readDd(html, 'ministry'),
    date_in_force: readDd(html, 'dateInForce'),
    last_change_in_force: readDd(html, 'lastChangeInForce'),
    eos_references: readEosReferences(html),
    archive_kind: archiveKind,
  };
}

export function extractLovdataParagraphs(
  html: string,
  meta: Omit<LovdataParagraphDoc, 'id' | 'paragraph' | 'excerpt'>,
): LovdataParagraphDoc[] {
  const articleRe = /<article[^>]*class=["'][^"']*legalArticle[^"']*["'][^>]*>([\s\S]*?)<\/article>/gi;
  const docs: LovdataParagraphDoc[] = [];
  let match: RegExpExecArray | null;
  let index = 0;
  while ((match = articleRe.exec(html)) !== null) {
    index += 1;
    const block = match[1] ?? '';
    const paragraphMatch = block.match(/legalArticleValue["']>\s*([^<]+)/i);
    const paragraph = paragraphMatch?.[1]?.trim() || `§${index}`;
    const excerpt = stripHtml(block).slice(0, 1200);
    if (!excerpt) continue;
    const id = `${meta.document_id}::${paragraph}`.replace(/\s+/g, '-');
    docs.push({
      ...meta,
      id,
      paragraph,
      excerpt,
    });
  }
  if (docs.length === 0) {
    const excerpt = stripHtml(html).slice(0, 1200);
    if (excerpt) {
      docs.push({
        ...meta,
        id: `${meta.document_id}::innledning`,
        paragraph: 'innledning',
        excerpt,
      });
    }
  }
  return docs;
}