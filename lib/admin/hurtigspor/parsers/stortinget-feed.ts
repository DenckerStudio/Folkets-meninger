import type { HurtigsporEventKind, HurtigsporSourceDocument } from '@/lib/admin/hurtigspor/types';
import { extractFactsFromSourceText } from '@/lib/admin/hurtigspor/source-facts';

export type StortingetPollRow = {
  sakId: string;
  title: string;
  resultText: string;
  decidedAtIso: string | null;
  sourceUrl: string;
  bodyText: string;
};

export function stortingetRowToSourceDocument(
  row: StortingetPollRow,
  detectedAtIso: string,
): HurtigsporSourceDocument | null {
  const eventKind = classifyStortingetRow(row);
  if (!eventKind) return null;
  const bodyText = [row.title, row.resultText, row.bodyText].filter(Boolean).join('\n\n');
  const facts = extractFactsFromSourceText(bodyText, eventKind);
  return {
    schema: 'fm-hurtigspor-source-v1',
    sourceKind: 'stortinget',
    sourceUrl: row.sourceUrl,
    title: row.title.trim(),
    bodyText: bodyText.trim(),
    publishedAtIso: row.decidedAtIso,
    detectedAtIso,
    eventKind,
    facts: {
      ...facts,
      stortingSakId: row.sakId,
      voteResult: row.resultText.trim() || facts.voteResult,
    },
  };
}

function classifyStortingetRow(row: StortingetPollRow): HurtigsporEventKind | null {
  const combined = `${row.title}\n${row.resultText}\n${row.bodyText}`;
  if (/\blov(?:en)?\s+i\s+sin\s+helhet\b/i.test(combined) && /\bvedtatt\b/i.test(combined)) {
    return 'lov_vedtatt';
  }
  if (/\benstemmig\s+vedtatt\b/i.test(combined)) {
    return 'ferdig_votering';
  }
  if (/\bvotering\b/i.test(combined) && /\b(vedtatt|forkastet)\b/i.test(combined)) {
    return 'ferdig_votering';
  }
  return null;
}