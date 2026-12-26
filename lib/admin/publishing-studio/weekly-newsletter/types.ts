import type { ChatHearing } from '@/lib/chat/stortinget-tools';

export type WeeklyNewsletterSectionId =
  | 'ukens-sak'
  | 'hva-folk-lurte'
  | 'ord-vs-handling'
  | 'hva-folk-mener'
  | 'horinger';

export type WeeklyNewsletterVotingHighlight = {
  issueId: string;
  title: string;
  href: string;
  daysLeftLabel: string | null;
};

export type WeeklyNewsletterPollSnapshot = {
  issueId: string;
  title: string;
  href: string;
  jaPercent: number | null;
  neiPercent: number | null;
  blankPercent: number | null;
  totalVotes: number | null;
  disclaimer: string;
};

export type WeeklyNewsletterOrdVsHandlingItem = {
  title: string;
  statementDate: string;
  statementSummary: string;
  sourceUrl: string;
  voteDate: string;
  issueId: string;
};

export type WeeklyNewsletterSources = {
  generatedAt: string;
  windowLabel: string;
  ukensSak: WeeklyNewsletterVotingHighlight | null;
  searchInsight: {
    topPages: Array<{ path: string; label: string; views: number }>;
    topSearches: Array<{ query: string; count: number }>;
    whySummary: string;
    whySource: 'ai' | 'deterministic';
  };
  ordVsHandling: WeeklyNewsletterOrdVsHandlingItem | null;
  folkMener: WeeklyNewsletterPollSnapshot | null;
  hearings: ChatHearing[];
};

export type WeeklyNewsletterDraft = {
  subject: string;
  preheader: string;
  html: string;
  sections: Record<WeeklyNewsletterSectionId, boolean>;
  sources: WeeklyNewsletterSources;
};