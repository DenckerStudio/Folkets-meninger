/**
 * Bygger publiserbar tekst kun fra ett primærdokument.
 * Ingen database, ingen søk, ingen berikelse fra andre kilder.
 */
import { containsRelativeTimeWords } from '@/lib/admin/ord-vs-handling/text-guard';
import {
  extractIkraftDateBoundToPhrase,
  extractVerbatimLeadSentence,
  firstSentenceSafe,
} from '@/lib/admin/hurtigspor/date-extract';
import type {
  HurtigsporGeneratedContent,
  HurtigsporSourceDocument,
} from '@/lib/admin/hurtigspor/types';
import { verifyVerbatimFactsInOutput } from '@/lib/admin/hurtigspor/content/verbatim-check';

export type BuildFromSingleSourceResult =
  | { ok: true; content: HurtigsporGeneratedContent; templateText: string }
  | { ok: false; reason: string };

export function buildHurtigsporContentFromSingleSource(
  doc: HurtigsporSourceDocument,
): BuildFromSingleSourceResult {
  const template = buildDeterministicTemplate(doc);
  if (!template.ok) {
    return { ok: false, reason: template.reason };
  }

  const optionalSakUrl = sakUrlIfIdInSource(doc);
  const content: HurtigsporGeneratedContent = {
    schema: 'fm-hurtigspor-content-v1',
    blogTitle: template.blogTitle,
    blogExcerpt: template.blogExcerpt,
    blogBodyMd: template.blogBodyMd,
    xText: clampSome(template.someLine, 280),
    blueskyText: clampSome(template.someLine, 300),
    usedAiSmoothing: false,
    templateFallback: true,
    primarySourceUrl: doc.sourceUrl,
    optionalSakUrl,
  };

  const verbatim = verifyVerbatimFactsInOutput({
    sourceText: doc.bodyText,
    sourceUrl: doc.sourceUrl,
    outputs: [
      content.blogTitle,
      content.blogExcerpt,
      content.blogBodyMd,
      content.xText,
      content.blueskyText,
    ],
  });
  if (!verbatim.ok) {
    return { ok: false, reason: verbatim.reason };
  }
  if (containsRelativeTimeWords(content.blogBodyMd)) {
    return { ok: false, reason: 'Mal inneholder relative tidsuttrykk.' };
  }

  return { ok: true, content, templateText: template.blogBodyMd };
}

function buildDeterministicTemplate(doc: HurtigsporSourceDocument):
  | {
      ok: true;
      blogTitle: string;
      blogExcerpt: string;
      blogBodyMd: string;
      someLine: string;
    }
  | { ok: false; reason: string } {
  if (!doc.title.trim() || doc.bodyText.trim().length < 40) {
    return { ok: false, reason: 'Kilden har for lite tekst til mal.' };
  }

  if (doc.eventKind === 'lov_ikrafttredelse') {
    const bound = extractIkraftDateBoundToPhrase(doc.bodyText);
    if (!bound.ok) {
      return { ok: false, reason: bound.reason };
    }
  }

  const lead =
    extractVerbatimLeadSentence(doc.bodyText, doc.eventKind) ??
    firstSentenceSafe(doc.bodyText);
  if (!lead || lead.length < 12) {
    return { ok: false, reason: 'Fant ingen ordrett setning å bygge fra.' };
  }

  const blogTitle = doc.title.trim().slice(0, 120);
  const lines = [lead, `Kilde: [primærkilde](${doc.sourceUrl})`];
  const sakUrl = sakUrlIfIdInSource(doc);
  if (sakUrl) {
    lines.push(`Stortingssak: [sak](${sakUrl})`);
  }

  const blogBodyMd = lines.join('\n\n');
  const blogExcerpt = firstSentenceSafe(lead).slice(0, 220);
  const someLine = `${blogTitle} ${doc.sourceUrl}`;

  return { ok: true, blogTitle, blogExcerpt, blogBodyMd, someLine };
}

function sakUrlIfIdInSource(doc: HurtigsporSourceDocument): string | null {
  const id = doc.facts.stortingSakId?.trim();
  if (!id) return null;
  if (!doc.bodyText.includes(id)) return null;
  return `https://www.folkets-meninger.no/saker/${encodeURIComponent(id)}`;
}

function clampSome(text: string, max: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1).trimEnd()}…`;
}