export type InterestFeedIssueRow = {
  id: string;
  title: string;
  category: string | null;
  aiLabels: string[];
  firstSeenAt: string | null;
  lastUpdatedAt: string | null;
  status: string | null;
  ferdigbehandlet: boolean | null;
  summary: string | null;
};

export type InterestFeedItem = {
  issueId: string;
  title: string;
  href: string;
  matchedThemes: string[];
  debateHeadline: string | null;
  sortKey: string;
};

export type InterestFeedPayload = {
  hasInterests: boolean;
  newItems: InterestFeedItem[];
  discussedItems: InterestFeedItem[];
};