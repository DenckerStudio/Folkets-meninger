export const POST_UPDATE_RECEIPT_EVENT_KINDS = [
  'stortinget_sak',
  'stortinget_horing',
  'external',
] as const;

export type PostUpdateReceiptEventKind = (typeof POST_UPDATE_RECEIPT_EVENT_KINDS)[number];

export type PostUpdateLinkContext = {
  slug: string;
  sourceEvent: string | null;
  relatedSakIds: string[];
  relatedHoringIds: string[];
  postSourceUrls: string[];
};

export type PostUpdateMatchEvidence = {
  kind: PostUpdateReceiptEventKind;
  certainty: 'certain';
  postSlug: string;
  matchedSakIds: string[];
  matchedHoringIds: string[];
  matchedSourceEvent: string | null;
  notes: string[];
};