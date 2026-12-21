export const MEILI_CROSS_SEARCH_KINDS = [
  'sak',
  'horing',
  'blogg',
  'sporsmal',
  'politiker_media',
] as const;

export type MeiliCrossSearchKind = (typeof MEILI_CROSS_SEARCH_KINDS)[number];

export type MeiliCrossSearchDocument = {
  id: string;
  kind: MeiliCrossSearchKind;
  title: string;
  excerpt: string;
  href: string;
  sourceLabel: string | null;
  politicianId: string | null;
  politicianName: string | null;
  topic: string | null;
  airDate: number | null;
  publishedAt: number | null;
};

export type TverrsokPublicHit = {
  id: string;
  kind: MeiliCrossSearchKind;
  title: string;
  excerpt: string;
  href: string;
  sourceLabel: string;
};

export function meiliDocumentId(kind: MeiliCrossSearchKind, entityId: string): string {
  return `${kind}:${entityId}`;
}

export function parseMeiliDocumentId(
  documentId: string,
): { kind: MeiliCrossSearchKind; entityId: string } | null {
  const sep = documentId.indexOf(':');
  if (sep <= 0) return null;
  const kind = documentId.slice(0, sep);
  if (!(MEILI_CROSS_SEARCH_KINDS as readonly string[]).includes(kind)) return null;
  const entityId = documentId.slice(sep + 1).trim();
  if (!entityId) return null;
  return { kind: kind as MeiliCrossSearchKind, entityId };
}