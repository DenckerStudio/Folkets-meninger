/** Redaksjonelle utkaststyper samlet i Redaksjonspulten. */
export const EDITORIAL_QUEUE_CONTENT_TYPES = [
  'blogginnlegg',
  'om-folkets-meninger',
  'debattutkast',
  'sak-utkast',
  'avstemningsutkast',
  'sammendrag',
  'oversettelse',
  'vekkerklokke-rapport',
  'innspill-forslag',
  'some-utkast',
  'nyhetsbrev-utkast',
] as const;

export type EditorialQueueContentType = (typeof EDITORIAL_QUEUE_CONTENT_TYPES)[number];

export type EditorialQueueStatus =
  | 'til_vurdering'
  | 'ny'
  | 'utkast'
  | 'flagget'
  | 'avvist'
  | 'utløpt';

export type EditorialFactReceiptReadiness = 'klar' | 'delvis' | 'mangler';

export type EditorialQueueItem = {
  /** Stabil nøkkel: `{type}:{id}` */
  key: string;
  contentType: EditorialQueueContentType;
  contentId: string;
  title: string;
  ingress: string | null;
  status: EditorialQueueStatus;
  statusLabel: string;
  updatedAt: string;
  /** Uendret updated_at fra publiseringsstudioet, inkludert mikrosekunder. */
  sourceUpdatedAt?: string;
  /** ISO-tidspunkt for ukekalender (vanligvis updatedAt). */
  calendarAt: string;
  sourceCount: number;
  factReceiptReadiness: EditorialFactReceiptReadiness;
  priority: number;
  reviewHref: string;
  /** Kort merknad, f.eks. utløpsfrist eller sak-id. */
  hint: string | null;
  /** Arkivvisning: rad fra godkjenning_queue_archive (Gjenopprett er mulig). */
  canRestoreFromQueueArchive?: boolean;
  /** Utløpt CMS-bloggutkast; separat fra SQL-arkivet. */
  canRestoreExpiredBlog?: boolean;
};

export function archiveVersion(item: Pick<EditorialQueueItem, 'sourceUpdatedAt' | 'updatedAt'>) {
  return item.sourceUpdatedAt ?? item.updatedAt;
}

export const EDITORIAL_CONTENT_TYPE_LABELS: Record<EditorialQueueContentType, string> = {
  blogginnlegg: 'Blogginnlegg',
  'om-folkets-meninger': 'Om FM',
  debattutkast: 'Debattutkast',
  'sak-utkast': 'Sak-utkast',
  avstemningsutkast: 'Avstemningsutkast',
  sammendrag: 'Sammendrag',
  oversettelse: 'Oversettelse',
  'vekkerklokke-rapport': 'Vekkerklokke-rapport',
  'innspill-forslag': 'Innspill-forslag',
  'some-utkast': 'SoMe-utkast',
  'nyhetsbrev-utkast': 'Nyhetsbrev-utkast',
};

export function editorialQueueItemKey(
  contentType: EditorialQueueContentType,
  contentId: string,
): string {
  return `${contentType}:${contentId.trim()}`;
}

export function parseEditorialQueueItemKey(
  raw: string | null | undefined,
): { contentType: EditorialQueueContentType; contentId: string } | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  const colon = trimmed.indexOf(':');
  if (colon <= 0) return null;
  const contentType = trimmed.slice(0, colon) as EditorialQueueContentType;
  const contentId = trimmed.slice(colon + 1).trim();
  if (!contentId) return null;
  if (!EDITORIAL_QUEUE_CONTENT_TYPES.includes(contentType)) return null;
  return { contentType, contentId };
}

export function parseOversettelseQueueContentId(
  contentId: string,
): { issueId: string; lang: 'nn' | 'en' } | null {
  const trimmed = contentId.trim();
  const colon = trimmed.lastIndexOf(':');
  if (colon <= 0) return null;
  const issueId = trimmed.slice(0, colon).trim();
  const lang = trimmed.slice(colon + 1).trim();
  if (!issueId) return null;
  if (lang !== 'nn' && lang !== 'en') return null;
  return { issueId, lang };
}