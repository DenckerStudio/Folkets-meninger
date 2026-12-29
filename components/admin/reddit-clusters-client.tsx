'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ExternalLink, Layers } from 'lucide-react';
import { AdminBackLink } from '@/components/admin/admin-back-link';
import { RedditLearningStatsPanel } from '@/components/admin/reddit-learning-stats-panel';
import { EmptyState } from '@/components/dashboard/empty-state';
import type { RedditSignalSubreddit } from '@/lib/admin/oppfanget/types';
import {
  REDDIT_CLUSTER_SORT_KEYS,
  redditClusterFiltersAreActive,
  type RedditClusterListFilters,
  type RedditClusterListResponse,
  type RedditClusterSummary,
  type RedditLearningStatsResponse,
} from '@/lib/reddit-signals/cluster-types';
import { buildRedditTemaerAdminPath } from '@/lib/reddit-signals/cluster-query';
import { REDDIT_CLUSTER_SORT_LABELS } from '@/lib/reddit-signals/cluster-labels';
import { REDDIT_SIGNAL_STATUS_LABELS } from '@/lib/reddit-signals/labels';
import { buildRedditSignalsAdminPath } from '@/lib/reddit-signals/query';
import type { RedditSignalListFilters } from '@/lib/reddit-signals/types';
import {
  RESEARCH_SIGNAL_METRIC_DESCRIPTIONS,
  ResearchMetricChip,
} from '@/components/admin/research-metric-chip';
import type { ResearchTopicSnapshot } from '@/lib/admin/research/topic-types';
import { buildResearchTopicAdminPath } from '@/lib/admin/research/cross-nav';
import { RedditSubredditBadge } from '@/lib/reddit-signals/format';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { ResearchAnimatedGroup } from '@/components/admin/motion/animated-group';
import { ResearchInsightStatCards } from '@/components/admin/motion/insight-stat-cards';
import { ResearchMagicCard } from '@/components/admin/motion/magic-card';
import { ResearchNumberTicker } from '@/components/admin/motion/number-ticker';
import { ResearchSearchField } from '@/components/admin/motion/research-search-field';
import { cn } from '@/lib/utils';

const FILTER_DEBOUNCE_MS = 300;
const fieldClass =
  'min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
const labelClass = 'text-xs font-medium text-muted-foreground';
const chipClass =
  'inline-flex items-center rounded-full border border-border bg-muted/50 px-2 py-0.5 text-[11px] font-medium tabular-nums text-foreground';

const SUBREDDIT_OPTIONS: { value: '' | RedditSignalSubreddit; label: string }[] = [
  { value: '', label: 'Alle subreddits' },
  { value: 'norge', label: 'r/norge' },
  { value: 'norske', label: 'r/norske' },
  { value: 'Nordmenn', label: 'r/Nordmenn' },
];

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

function signalListFiltersForCluster(clusterId: string): RedditSignalListFilters {
  return {
    subreddit: '',
    topic: '',
    cluster: clusterId,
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
  };
}

function StatusDistribution({ cluster }: { cluster: RedditClusterSummary }) {
  const entries = (
    Object.entries(cluster.statusCounts) as [keyof typeof cluster.statusCounts, number][]
  )
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);

  if (entries.length === 0) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }

  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Statusfordeling">
      {entries.map(([status, count]) => (
        <li key={status}>
          <span className={chipClass}>
            {REDDIT_SIGNAL_STATUS_LABELS[status]}: {count}
          </span>
        </li>
      ))}
    </ul>
  );
}

function clusterCardTitle(cluster: RedditClusterSummary): string {
  const topTitle = cluster.topPost?.title?.trim();
  if (topTitle) return topTitle;
  if (cluster.topics[0]) return cluster.topics[0];
  return cluster.clusterId;
}

function ClusterMetrics({ cluster }: { cluster: RedditClusterSummary }) {
  const growth =
    cluster.growth24h === null
      ? '—'
      : `${cluster.growth24h >= 0 ? '+' : ''}${cluster.growth24h.toLocaleString('nb-NO')}`;
  return (
    <div className="flex flex-wrap gap-1.5">
      <ResearchMetricChip
        label="Poeng"
        value={cluster.sumScore.toLocaleString('nb-NO')}
        description="Sum poeng for alle signaler i temaklyngen."
      />
      <ResearchMetricChip
        label="Kommentarer"
        value={cluster.sumComments.toLocaleString('nb-NO')}
        description="Sum kommentarer i temaklyngen."
      />
      <ResearchMetricChip
        label="Vekst 24 t"
        value={growth}
        description={RESEARCH_SIGNAL_METRIC_DESCRIPTIONS.growth24h}
      />
      <ResearchMetricChip
        label="Seriøsitet"
        value={`${cluster.seriousnessScore}`}
        description={`Gjennomsnittlig ${RESEARCH_SIGNAL_METRIC_DESCRIPTIONS.seriousness}`}
      />
    </div>
  );
}

function ClusterCard({
  cluster,
  preview,
  topicSnapshot,
}: {
  cluster: RedditClusterSummary;
  preview?: string;
  topicSnapshot?: ResearchTopicSnapshot | null;
}) {
  const signalsHref = buildRedditSignalsAdminPath(
    signalListFiltersForCluster(cluster.clusterId),
    preview === 'fixture' ? 'fixture' : null,
  );
  const heading = clusterCardTitle(cluster);
  const showClusterIdBelow = heading !== cluster.clusterId;

  return (
    <ResearchMagicCard className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-foreground line-clamp-2">{heading}</h3>
            <span className={chipClass}>{cluster.postCount} innlegg</span>
          </div>
          {showClusterIdBelow ? (
            <p className="text-xs text-muted-foreground break-all">Klynge: {cluster.clusterId}</p>
          ) : null}
          <ClusterMetrics cluster={cluster} />
          {topicSnapshot?.topicId ? (
            <p className="text-xs">
              <Link
                href={buildResearchTopicAdminPath(topicSnapshot.topicId)}
                className={cn('font-medium text-brand hover:underline', VURDER_FOCUS_RING)}
              >
                Tema-brief
              </Link>
            </p>
          ) : null}
          {cluster.topics.length > 0 ? (
            <p className="text-xs text-muted-foreground">
              Temaer: <span className="text-foreground">{cluster.topics.join(', ')}</span>
            </p>
          ) : null}
          <div className="flex flex-wrap gap-1.5">
            {cluster.subreddits.map((sub) => (
              <RedditSubredditBadge key={sub} subreddit={sub} />
            ))}
          </div>
        </div>
        <Link
          href={signalsHref}
          className={cn(
            'inline-flex min-h-11 shrink-0 items-center rounded-lg border border-border bg-background px-3 text-xs font-medium text-brand hover:bg-muted',
            VURDER_FOCUS_RING,
          )}
        >
          Vis signaler
        </Link>
      </div>

      {cluster.topPost ? (
        <div className="mt-3 rounded-lg border border-border/80 bg-muted/30 p-3">
          <p className="text-xs font-medium text-muted-foreground">Toppinnlegg</p>
          <a
            href={cluster.topPost.url}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              'mt-1 inline-flex min-h-11 max-w-full items-center gap-1 text-sm font-medium text-brand hover:underline',
              VURDER_FOCUS_RING,
            )}
          >
            <span className="line-clamp-2">{cluster.topPost.title}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
          </a>
          <p className="mt-1 text-xs tabular-nums text-muted-foreground">
            {cluster.topPost.score.toLocaleString('nb-NO')} poeng ·{' '}
            {cluster.topPost.numComments.toLocaleString('nb-NO')} kommentarer
          </p>
        </div>
      ) : null}

      <div className="mt-3">
        <p className="mb-1.5 text-xs font-medium text-muted-foreground">Status</p>
        <StatusDistribution cluster={cluster} />
      </div>
    </ResearchMagicCard>
  );
}

export default function RedditClustersClient({
  initialData,
  initialFilters,
  learningStats,
  devPreview,
  researchTopicsByCluster = {},
  hideLegacyRedditUi = false,
  embeddedInE2eHub = false,
}: {
  initialData: RedditClusterListResponse;
  initialFilters: RedditClusterListFilters;
  learningStats: RedditLearningStatsResponse;
  devPreview?: string;
  researchTopicsByCluster?: Record<string, ResearchTopicSnapshot>;
  /** Skjul subreddit-statistikk og eldre Reddit-sjargong i UI. */
  hideLegacyRedditUi?: boolean;
  embeddedInE2eHub?: boolean;
}) {
  const router = useRouter();
  const [isListPending, startListTransition] = useTransition();
  const urlSyncReadyRef = useRef(false);
  const suppressUrlSyncRef = useRef(false);

  const [subreddit, setSubreddit] = useState(initialFilters.subreddit);
  const [topic, setTopic] = useState(initialFilters.topic);
  const [minPosts, setMinPosts] = useState(
    initialFilters.minPosts !== null ? String(initialFilters.minPosts) : '',
  );
  const [sort, setSort] = useState(initialFilters.sort);
  const debouncedTopic = useDebouncedValue(topic, FILTER_DEBOUNCE_MS);
  const debouncedMinPosts = useDebouncedValue(minPosts, FILTER_DEBOUNCE_MS);

  const parseFilterNum = (s: string) => {
    const t = s.trim();
    if (!t) return null;
    const n = Number.parseInt(t, 10);
    return Number.isFinite(n) && n >= 0 ? n : null;
  };

  const urlFilters = useMemo<RedditClusterListFilters>(
    () => ({
      subreddit,
      topic: debouncedTopic.trim(),
      minPosts: parseFilterNum(debouncedMinPosts),
      sort,
    }),
    [subreddit, debouncedTopic, debouncedMinPosts, sort],
  );

  const previewParam = devPreview === 'fixture' ? 'fixture' : null;

  const filtersActive = redditClusterFiltersAreActive(initialFilters);

  useEffect(() => {
    if (embeddedInE2eHub) return;
    if (suppressUrlSyncRef.current) return;
    const path = buildRedditTemaerAdminPath(urlFilters, previewParam);
    if (!urlSyncReadyRef.current) {
      urlSyncReadyRef.current = true;
      if (typeof window !== 'undefined') {
        const current = window.location.pathname + window.location.search;
        if (path === current) return;
      }
    }
    startListTransition(() => {
      router.replace(path, { scroll: false });
    });
  }, [embeddedInE2eHub, urlFilters, previewParam, router]);

  const clearFilters = () => {
    suppressUrlSyncRef.current = true;
    setSubreddit('');
    setTopic('');
    setMinPosts('');
    setSort('posts');
    const cleared: RedditClusterListFilters = {
      subreddit: '',
      topic: '',
      minPosts: null,
      sort: 'posts',
    };
    if (!embeddedInE2eHub) {
      startListTransition(() => {
        router.replace(buildRedditTemaerAdminPath(cleared, previewParam), { scroll: false });
      });
    }
    window.setTimeout(() => {
      suppressUrlSyncRef.current = false;
    }, FILTER_DEBOUNCE_MS + 50);
  };

  return (
    <div className="space-y-6" data-testid="research-temaer-root">
      {!hideLegacyRedditUi ? <AdminBackLink /> : null}
      {initialData.previewFixture ? (
        <p className="text-xs text-amber-700 dark:text-amber-400">
          Forhåndsvisning med fixture-data (kun utvikling).
        </p>
      ) : null}

      {!hideLegacyRedditUi ? <RedditLearningStatsPanel data={learningStats} /> : null}

      <ResearchInsightStatCards
        className="max-w-none"
        insights={[
          {
            id: 'filtered',
            label: 'Temaklynger i listen',
            value: (
              <ResearchNumberTicker
                value={initialData.filteredTotal}
                className="text-lg font-semibold"
              />
            ),
          },
          {
            id: 'total',
            label: 'Totalt i databasen',
            value: (
              <ResearchNumberTicker
                value={initialData.totalClusters}
                className="text-lg font-semibold"
              />
            ),
          },
        ]}
      />

      <section className="rounded-xl border border-border bg-card p-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Layers className="h-4 w-4 text-brand" aria-hidden />
          Temaklynger
        </h2>
        <div
          className={cn(
            'mt-3 grid gap-3 sm:grid-cols-2',
            hideLegacyRedditUi ? 'lg:grid-cols-3' : 'lg:grid-cols-4',
          )}
        >
          {hideLegacyRedditUi ? null : (
            <label className="block text-sm">
              <span className={labelClass}>Subreddit</span>
              <select
                className={cn(fieldClass, 'mt-1')}
                value={subreddit}
                onChange={(e) => setSubreddit(e.target.value as RedditSignalSubreddit | '')}
              >
                {SUBREDDIT_OPTIONS.map((o) => (
                  <option key={o.label} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="block text-sm">
            <ResearchSearchField
              className="mt-1"
              label="Tema"
              value={topic}
              onChange={setTopic}
              placeholder="Delstreng i tema"
            />
          </div>
          <label className="block text-sm">
            <span className={labelClass}>Min. innlegg i klynge</span>
            <input
              type="number"
              min={0}
              className={cn(fieldClass, 'mt-1')}
              value={minPosts}
              onChange={(e) => setMinPosts(e.target.value)}
            />
          </label>
          <label className="block text-sm">
            <span className={labelClass}>Sortering</span>
            <select
              className={cn(fieldClass, 'mt-1')}
              value={sort}
              onChange={(e) => setSort(e.target.value as RedditClusterListFilters['sort'])}
            >
              {REDDIT_CLUSTER_SORT_KEYS.map((key) => (
                <option key={key} value={key}>
                  {REDDIT_CLUSTER_SORT_LABELS[key]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={clearFilters}
            className={cn(
              'inline-flex min-h-11 items-center rounded-lg border border-border bg-card px-4 text-sm hover:bg-muted',
              VURDER_FOCUS_RING,
            )}
          >
            Nullstill filter
          </button>
          {isListPending ? (
            <span className="inline-flex min-h-11 items-center text-xs text-muted-foreground" role="status">
              Oppdaterer …
            </span>
          ) : null}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Viser {initialData.filteredTotal} av {initialData.totalClusters} temaklynger
          {hideLegacyRedditUi
            ? '.'
            : initialData.unclusteredCount > 0
              ? ` (${initialData.unclusteredCount} signaler uten klynge er ikke med her).`
              : '.'}
        </p>
      </section>

      {initialData.tableMissing ? (
        <p className="text-sm text-destructive" role="alert">
          {initialData.tableMissingMessage}
        </p>
      ) : initialData.clusters.length === 0 && filtersActive ? (
        <EmptyState
          icon={<Layers className="h-8 w-8 text-muted-foreground" aria-hidden />}
          title="Ingen klynger matcher filteret"
          description="Prøv andre filterverdier, eller nullstill for å se alle klynger."
          action={
            <button
              type="button"
              onClick={clearFilters}
              className={cn(
                'inline-flex min-h-11 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium hover:bg-muted',
                VURDER_FOCUS_RING,
              )}
            >
              Nullstill filter
            </button>
          }
        />
      ) : initialData.clusters.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-8 w-8 text-muted-foreground" aria-hidden />}
          title="Ingen temaklynger"
          description="Når n8n har gruppert interessesignaler i temaklynger, vises de her."
        />
      ) : (
        <ResearchAnimatedGroup preset="slide" className="space-y-4" asChild="article">
          {initialData.clusters.map((cluster) => (
            <ClusterCard
              key={cluster.clusterId}
              cluster={cluster}
              preview={devPreview}
              topicSnapshot={researchTopicsByCluster[cluster.clusterId]}
            />
          ))}
        </ResearchAnimatedGroup>
      )}
    </div>
  );
}