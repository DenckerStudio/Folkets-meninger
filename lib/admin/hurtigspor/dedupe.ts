import type { HurtigsporSourceDocument } from '@/lib/admin/hurtigspor/types';

export function buildHurtigsporDedupeKey(doc: HurtigsporSourceDocument): string {
  const law = normalizeKeyPart(doc.facts.lawRef ?? '');
  const sak = doc.facts.stortingSakId?.trim() ?? '';
  const ikraft = doc.facts.ikraftDato?.trim() ?? '';
  const titleKey = normalizeTitleKey(doc.title);
  if (sak) return `sak:${sak}:${doc.eventKind}`;
  if (law && ikraft) return `lov:${law}:${ikraft}`;
  if (law) return `lov:${law}:${titleKey.slice(0, 48)}`;
  return `title:${titleKey}:${doc.eventKind}`;
}

export function shouldSkipAsDuplicate(params: {
  dedupeKey: string;
  existingKeys: Set<string>;
}): boolean {
  return params.existingKeys.has(params.dedupeKey);
}

function normalizeTitleKey(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-zæøå0-9]+/gi, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function normalizeKeyPart(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-zæøå0-9]+/gi, '-')
    .replace(/^-+|-+$/g, '');
}