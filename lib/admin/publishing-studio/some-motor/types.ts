import type { AutoSomeChannel } from '@/lib/admin/publishing-studio/some-motor/config';
import type { PublishingSomeChannel } from '@/lib/admin/publishing-studio/channels';

export type SomeMotorAutoSourceKind =
  | 'blog'
  | 'traffic'
  | 'search'
  | 'ord_vs_handling'
  | 'debatten'
  | 'stortinget_activity';

export type SomeMotorRelatedKind =
  | 'blog'
  | 'sak'
  | 'ord_vs_handling'
  | 'debatten'
  | 'search';

export type SomeMotorCandidate = {
  fingerprint: string;
  autoSourceKind: SomeMotorAutoSourceKind;
  relatedKind: SomeMotorRelatedKind;
  relatedId: string;
  relatedTitle: string;
  canonicalUrl: string;
  sourceCorpus: string;
  suggestedBody: string;
  factReceipt: Record<string, unknown>;
  issueId: string | null;
  /** Sak-milepæl for tverrgående dedup (vote/soon/hearing/summary/interest). */
  sakMilestone?: string | null;
};

export type SomeMotorSkipReason =
  | 'duplicate'
  | 'freshness'
  | 'editorial_guard'
  | 'unverified_vote'
  | 'empty_copy'
  | 'blog_insufficient'
  | 'table_missing'
  | 'insert_failed'
  | 'quality_gate';

export type SomeMotorSkipEntry = {
  fingerprint: string;
  reason: SomeMotorSkipReason;
  detail: string;
};

export type SomeMotorRunPreview = {
  fingerprint: string;
  channel: PublishingSomeChannel;
  autoSourceKind: SomeMotorAutoSourceKind;
  relatedTitle: string;
  composedPreview: string;
  bodyText: string;
  copySource: 'deterministic' | 'ai';
  linkUrl: string | null;
};

export type SomeMotorRunResult = {
  ok: true;
  created: Array<{ id: string; fingerprint: string; channel: PublishingSomeChannel }>;
  skipped: SomeMotorSkipEntry[];
  channels: AutoSomeChannel[];
  candidateCount?: number;
  previews?: SomeMotorRunPreview[];
  dryRun?: boolean;
};

export function isAutoSomeChannel(channel: PublishingSomeChannel): channel is AutoSomeChannel {
  return channel === 'x' || channel === 'bluesky';
}