'use client';

import Link from 'next/link';
import {
  buildResearchOppfangetAdminPathForCluster,
  buildResearchOppfangetAdminPathForSignal,
  buildResearchSignalsAdminPathForCluster,
  buildResearchSignalsAdminPathForSignal,
  buildResearchTopicAdminPath,
} from '@/lib/admin/research/cross-nav';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

const linkClass = cn(
  'inline-flex min-h-11 items-center text-xs font-medium text-brand hover:underline',
  VURDER_FOCUS_RING,
);

type ResearchSignalLinksProps = {
  signalId: string;
  clusterId?: string | null;
  researchTopicId?: string | null;
  devPreview?: string;
};

/** Lenker fra interessesignal til oppfanget, temaklynge og tema-brief. */
export function ResearchSignalRelatedNav({
  signalId,
  clusterId,
  researchTopicId,
  devPreview,
}: ResearchSignalLinksProps) {
  const topicId = researchTopicId?.trim();
  const cluster = clusterId?.trim();
  return (
    <nav className="flex flex-wrap gap-x-4 gap-y-1" aria-label="Koblede research-visninger">
      <Link
        href={buildResearchOppfangetAdminPathForSignal(signalId, devPreview)}
        className={linkClass}
      >
        Oppfanget
      </Link>
      {cluster ? (
        <Link
          href={buildResearchSignalsAdminPathForCluster(cluster, devPreview)}
          className={linkClass}
        >
          Temaklynge
        </Link>
      ) : null}
      {topicId ? (
        <Link href={buildResearchTopicAdminPath(topicId)} className={linkClass}>
          Tema-brief
        </Link>
      ) : null}
    </nav>
  );
}

type ResearchOppfangetRedditLinksProps = {
  signalId: string;
  researchTopicId?: string | null;
  devPreview?: string;
};

export function ResearchOppfangetRedditRelatedNav({
  signalId,
  researchTopicId,
  devPreview,
}: ResearchOppfangetRedditLinksProps) {
  const topicId = researchTopicId?.trim();
  return (
    <nav className="flex flex-wrap gap-x-4 gap-y-1" aria-label="Koblede research-visninger">
      <Link
        href={buildResearchSignalsAdminPathForSignal(signalId, devPreview)}
        className={linkClass}
      >
        Interessesignal
      </Link>
      {topicId ? (
        <Link href={buildResearchTopicAdminPath(topicId)} className={linkClass}>
          Tema-brief
        </Link>
      ) : null}
    </nav>
  );
}

type ResearchOppfangetClusterLinksProps = {
  clusterId: string;
  researchTopicId?: string | null;
  devPreview?: string;
};

export function ResearchOppfangetClusterRelatedNav({
  clusterId,
  researchTopicId,
  devPreview,
}: ResearchOppfangetClusterLinksProps) {
  const topicId = researchTopicId?.trim();
  return (
    <nav className="flex flex-wrap gap-x-4 gap-y-1" aria-label="Koblede research-visninger">
      <Link
        href={buildResearchSignalsAdminPathForCluster(clusterId, devPreview)}
        className={linkClass}
      >
        Interessesignaler
      </Link>
      {topicId ? (
        <Link href={buildResearchTopicAdminPath(topicId)} className={linkClass}>
          Tema-brief
        </Link>
      ) : null}
    </nav>
  );
}

type ResearchTopicLinksProps = {
  sourceKind: 'cluster' | 'reddit';
  clusterId?: string | null;
  redditSignalId?: string | null;
  signalCount?: number;
  seriousnessScore?: number;
  devPreview?: string;
};

export function ResearchTopicRelatedNav({
  sourceKind,
  clusterId,
  redditSignalId,
  signalCount,
  seriousnessScore,
  devPreview,
}: ResearchTopicLinksProps) {
  const cluster = clusterId?.trim();
  const signal = redditSignalId?.trim();
  const countLabel =
    typeof signalCount === 'number'
      ? signalCount === 1
        ? '1 signal'
        : `${signalCount} signaler`
      : null;
  const scoreLabel =
    typeof seriousnessScore === 'number'
      ? `Seriøsitet ${seriousnessScore}/100`
      : null;

  return (
    <div className="space-y-2 rounded-xl border border-border bg-card p-4">
      <h2 className="text-sm font-semibold text-foreground">Koblinger</h2>
      {(countLabel || scoreLabel) && (
        <p className="text-sm text-muted-foreground">
          {[countLabel, scoreLabel].filter(Boolean).join(' · ')}
        </p>
      )}
      <nav className="flex flex-wrap gap-x-4 gap-y-1" aria-label="Koblede research-visninger">
        {sourceKind === 'cluster' && cluster ? (
          <>
            <Link
              href={buildResearchSignalsAdminPathForCluster(cluster, devPreview)}
              className={linkClass}
            >
              Interessesignaler
            </Link>
            <Link
              href={buildResearchOppfangetAdminPathForCluster(cluster, devPreview)}
              className={linkClass}
            >
              Oppfanget-sak
            </Link>
          </>
        ) : null}
        {sourceKind === 'reddit' && signal ? (
          <>
            <Link
              href={buildResearchSignalsAdminPathForSignal(signal, devPreview)}
              className={linkClass}
            >
              Interessesignal
            </Link>
            <Link
              href={buildResearchOppfangetAdminPathForSignal(signal, devPreview)}
              className={linkClass}
            >
              Oppfanget
            </Link>
          </>
        ) : null}
      </nav>
    </div>
  );
}