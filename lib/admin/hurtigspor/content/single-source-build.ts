/**
 * Bygger publiserbar tekst kun fra ett primærdokument.
 * Ingen database, ingen søk, ingen berikelse fra andre kilder.
 */
import { containsRelativeTimeWords } from '@/lib/admin/ord-vs-handling/text-guard';
import type {
  HurtigsporGeneratedContent,
  HurtigsporSourceDocument,
} from '@/lib/admin/hurtigspor/types';
import { verifyVerbatimFactsInOutput } from '@/lib/admin/hurtigspor/content/verbatim-check';

const ACTOR_LABEL: Record<HurtigsporSourceDocument['facts']['actor'], string> = {
  stortinget: 'Stortinget',
  regjering: 'Regjeringen',
  direktorat: 'et direktorat',
  ukjent: 'myndighetene',
};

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

export function applyAiSmoothingToTemplate(params: {
  doc: HurtigsporSourceDocument;
  templateBodyMd: string;
  smoothedBodyMd: string;
}): BuildFromSingleSourceResult {
  const optionalSakUrl = sakUrlIfIdInSource(params.doc);
  const blogTitle = params.doc.title.trim().slice(0, 120);
  const blogExcerpt = firstSentence(params.smoothedBodyMd).slice(0, 220);
  const content: HurtigsporGeneratedContent = {
    schema: 'fm-hurtigspor-content-v1',
    blogTitle,
    blogExcerpt,
    blogBodyMd: params.smoothedBodyMd.trim(),
    xText: clampSome(`${blogTitle} ${params.doc.sourceUrl}`, 280),
    blueskyText: clampSome(`${blogTitle} ${params.doc.sourceUrl}`, 300),
    usedAiSmoothing: true,
    templateFallback: false,
    primarySourceUrl: params.doc.sourceUrl,
    optionalSakUrl,
  };

  const verbatim = verifyVerbatimFactsInOutput({
    sourceText: params.doc.bodyText,
    outputs: [
      content.blogTitle,
      content.blogExcerpt,
      content.blogBodyMd,
      content.xText,
      content.blueskyText,
    ],
  });
  if (!verbatim.ok) {
    return buildHurtigsporContentFromSingleSource(params.doc);
  }
  return { ok: true, content, templateText: params.templateBodyMd };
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
  const actor = ACTOR_LABEL[doc.facts.actor];
  const law = doc.facts.lawRef;
  const ikraft = doc.facts.ikraftDato;
  const vote = doc.facts.voteResult;

  if (!doc.title.trim() || doc.bodyText.trim().length < 40) {
    return { ok: false, reason: 'Kilden har for lite tekst til mal.' };
  }

  const blogTitle = doc.title.trim().slice(0, 120);
  const lines: string[] = [];

  if (doc.eventKind === 'lov_ikrafttredelse') {
    if (!ikraft) return { ok: false, reason: 'Fant ingen ikrafttredelsesdato i kilden.' };
    lines.push(
      `${actor} har besluttet at endringer${law ? ` i ${law}` : ''} trer i kraft ${ikraft}.`,
    );
  } else if (doc.eventKind === 'lov_vedtatt') {
    lines.push(
      `${actor} har vedtatt${law ? ` ${law}` : ' en lovendring'}${vote ? `. ${vote}` : '.'}`,
    );
  } else {
    if (!vote) return { ok: false, reason: 'Fant ikke votasjonsresultat i kilden.' };
    lines.push(`${actor}: ${vote}`);
  }

  lines.push(`Kilde: [primærkilde](${doc.sourceUrl})`);
  const sakUrl = sakUrlIfIdInSource(doc);
  if (sakUrl) {
    lines.push(`Stortingssak: [sak](${sakUrl})`);
  }

  const blogBodyMd = lines.join('\n\n');
  const blogExcerpt = firstSentence(lines[0]).slice(0, 220);
  const someLine = `${blogTitle} ${doc.sourceUrl}`;

  return { ok: true, blogTitle, blogExcerpt, blogBodyMd, someLine };
}

function sakUrlIfIdInSource(doc: HurtigsporSourceDocument): string | null {
  const id = doc.facts.stortingSakId?.trim();
  if (!id) return null;
  if (!doc.bodyText.includes(id)) return null;
  return `https://www.folkets-meninger.no/saker/${encodeURIComponent(id)}`;
}

function firstSentence(text: string): string {
  const match = text.match(/^[^.!?]+[.!?]?/);
  return match?.[0]?.trim() ?? text.trim();
}

function clampSome(text: string, max: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1).trimEnd()}…`;
}