import type { AutoSomeChannel } from '@/lib/admin/publishing-studio/some-motor/config';
import type { PublishingSomeChannel } from '@/lib/admin/publishing-studio/channels';

export type SomeMotorAutoSourceKind =
  | 'blog'
  | 'traffic'
  | 'search'
  | 'ord_vs_handling'
  | 'debatten';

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
};

export type SomeMotorSkipReason =
  | 'duplicate'
  | 'freshness'
  | 'editorial_guard'
  | 'unverified_vote'
  | 'empty_copy'
  | 'table_missing'
  | 'insert_failed';

export type SomeMotorSkipEntry = {
  fingerprint: string;
  reason: SomeMotorSkipReason;
  detail: string;
};

export type SomeMotorRunResult = {
  ok: true;
  created: Array<{ id: string; fingerprint: string; channel: PublishingSomeChannel }>;
  skipped: SomeMotorSkipEntry[];
  channels: AutoSomeChannel[];
};

export function isAutoSomeChannel(channel: PublishingSomeChannel): channel is AutoSomeChannel {
  return channel === 'x' || channel === 'bluesky';
}