import { buildOppfangetAdminPath } from '@/lib/admin/oppfanget/query';
import type { OppfangetFilterInput } from '@/lib/admin/oppfanget/filters';
import { buildRedditSignalsAdminPath } from '@/lib/reddit-signals/query';
import type { RedditSignalListFilters } from '@/lib/reddit-signals/types';
import { routes } from '@/lib/routes';

const EMPTY_SIGNAL_FILTERS = (): RedditSignalListFilters => ({
  subreddit: '',
  topic: '',
  cluster: '',
  signalId: '',
  minScore: null,
  minComments: null,
  minRelevance: null,
  onlyWorthReplying: false,
  status: '',
  hideRemoved: false,
  onlyWithSakLink: false,
  spikeFocus: null,
  sort: 'engagement',
});

export function buildResearchSignalsAdminPathForCluster(
  clusterId: string,
  preview?: string | null,
): string {
  return buildRedditSignalsAdminPath(
    { ...EMPTY_SIGNAL_FILTERS(), cluster: clusterId },
    preview,
  );
}

export function buildResearchSignalsAdminPathForSignal(
  signalId: string,
  preview?: string | null,
): string {
  return buildRedditSignalsAdminPath(
    { ...EMPTY_SIGNAL_FILTERS(), signalId },
    preview,
  );
}

export function buildResearchOppfangetAdminPathForSignal(
  signalId: string,
  preview?: string | null,
): string {
  const filters: OppfangetFilterInput = { signalId };
  return buildOppfangetAdminPath(filters, preview);
}

export function buildResearchOppfangetAdminPathForCluster(
  clusterId: string,
  preview?: string | null,
): string {
  return routes.adminResearchCluster(clusterId);
}

export function buildResearchTopicAdminPath(topicId: string): string {
  return routes.adminResearchTopic(topicId);
}