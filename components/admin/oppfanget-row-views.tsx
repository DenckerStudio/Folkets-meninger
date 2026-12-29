'use client';

import Link from 'next/link';
import { PublicSiteLink } from '@/components/admin/public-site-link';
import { AlertTriangle, ExternalLink } from 'lucide-react';
import { formatOppfangetConfidence } from '@/lib/admin/oppfanget/format-confidence';
import {
  OPPFANGET_DISPLAY_STATUS_LABELS,
  OPPFANGET_DISPLAY_TYPE_LABELS,
} from '@/lib/admin/oppfanget/mapping';
import { formatSensitiveTemaCell } from '@/lib/admin/oppfanget/sensitive-category';
import type { OppfangetClusterRow, OppfangetRedditRow, OppfangetRow } from '@/lib/admin/oppfanget/types';
import { isOppfangetRedditRow } from '@/lib/admin/oppfanget/types';
import { REEL_TEXT_HIT } from '@/lib/polls/reel-tap-targets';
import { ResearchRowActions } from '@/components/admin/research-row-actions';
import type { ResearchBriefsByKind } from '@/lib/admin/research/service';
import type { ResearchTopicSnapshot } from '@/lib/admin/research/topic-types';
import { ResearchTopicUseFindingButton } from '@/components/admin/research-topic-use-finding-button';
import { adminReelDraftUrl } from '@/lib/admin/research/labels';
import { routes } from '@/lib/routes';
import { formatOppfangetSourcePublisher } from '@/lib/admin/oppfanget/source-display';
import {
  ResearchOppfangetClusterRelatedNav,
  ResearchOppfangetRedditRelatedNav,
} from '@/components/admin/research-related-nav';
import {
  RedditEngagementMeta,
  RedditSubredditBadge,
  redditRelatedIssueLinkLabel,
  redditSnapshotUpdatedLabel,
} from '@/lib/reddit-signals/format';
import { createAppDateTimeFormat } from '@/lib/format/date';
import { cn } from '@/lib/utils';

const mobileTextLinkClass = cn(
  REEL_TEXT_HIT,
  'gap-1 text-xs font-medium text-brand hover:underline',
);
const tapLinkClass =
  'inline-flex min-h-11 max-w-full items-center gap-1 break-words text-brand hover:underline';

export function splitNbDateTime(iso: string): { date: string; time: string } {
  try {
    const d = new Date(iso);
    return {
      date: createAppDateTimeFormat({
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).format(d),
      time: createAppDateTimeFormat({
        hour: '2-digit',
        minute: '2-digit',
      }).format(d),
    };
  } catch {
    return { date: iso, time: '' };
  }
}

export function formatOppfangetDateTime(iso: string): string {
  const { date, time } = splitNbDateTime(iso);
  return time ? `${date} ${time}` : date;
}

function formatAsOfDate(value: string): string {
  const d = new Date(value.includes('T') ? value : `${value}T12:00:00`);
  if (Number.isNaN(d.getTime())) return value;
  return createAppDateTimeFormat({
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

export function oppfangetHasScale(row: OppfangetClusterRow): boolean {
  return Boolean(row.scale?.value);
}

export function formatOppfangetScale(row: OppfangetClusterRow): string {
  if (!row.scale?.value) return '—';
  const unit = row.scale.unit ?? '';
  const parts = [`ca. ${row.scale.value.toLocaleString('nb-NO')}${unit ? ` ${unit}` : ''}`];
  if (row.scale.asOf) parts.push(`(${formatAsOfDate(row.scale.asOf)})`);
  return parts.join(' ');
}

export function oppfangetPollLink(row: OppfangetClusterRow): string | null {
  if (!row.pollId) return null;
  if (row.pollStatus === 'draft') return adminReelDraftUrl(row.pollId);
  return routes.poll(row.pollId);
}

function StatusBadge({ row }: { row: OppfangetClusterRow }) {
  return (
    <span
      className={cn(
        'inline-flex max-w-full whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium leading-snug',
        row.displayStatus === 'avvist' && 'bg-destructive/10 text-destructive',
        row.displayStatus === 'publisert' && 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
        row.displayStatus === 'utkast_laget' && 'bg-brand/10 text-brand',
        row.displayStatus === 'under_terskel' && 'bg-muted text-muted-foreground',
        row.displayStatus === 'oppfanget' && 'bg-muted/60 text-foreground',
      )}
    >
      {OPPFANGET_DISPLAY_STATUS_LABELS[row.displayStatus]}
    </span>
  );
}

function ScaleSourceLink({ url, mobile = false }: { url: string; mobile?: boolean }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={mobile ? mobileTextLinkClass : cn(tapLinkClass, 'text-xs')}
    >
      Tall-kilde
      <ExternalLink className="ml-1.5 h-3.5 w-3.5 shrink-0" aria-hidden />
    </a>
  );
}

function SourcesList({ row, mobile = false }: { row: OppfangetClusterRow; mobile?: boolean }) {
  if (row.sources.length === 0) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }
  const linkClass = mobile ? cn(mobileTextLinkClass, 'break-words') : tapLinkClass;
  return (
    <ul className="space-y-0.5">
      {row.sources.map((s) => (
        <li key={s.id} className="text-xs leading-snug">
          <a
            href={s.url}
            target="_blank"
            rel="noopener noreferrer"
            className={linkClass}
          >
            <span className="break-words">{formatOppfangetSourcePublisher(s)}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
          </a>
          {s.signalOnly ? <span className="text-muted-foreground"> (signal)</span> : null}
        </li>
      ))}
    </ul>
  );
}

function PollLinkCell({ row, mobile = false }: { row: OppfangetClusterRow; mobile?: boolean }) {
  const link = oppfangetPollLink(row);
  if (!link) return <span className="text-xs text-muted-foreground">—</span>;
  const isDraft = row.pollStatus === 'draft';
  const label = mobile
    ? isDraft
      ? 'Åpne utkast'
      : 'Åpne avstemning'
    : isDraft
      ? 'Utkast'
      : 'Avstemning';
  return (
    <PublicSiteLink
      href={link}
      className={mobile ? mobileTextLinkClass : cn(tapLinkClass, 'font-medium')}
      aria-label={isDraft ? 'Åpne utkast' : 'Åpne avstemning'}
    >
      {label}
    </PublicSiteLink>
  );
}

function RedditRelatedIssueCell({ row }: { row: OppfangetRedditRow }) {
  if (!row.relatedIssueId) {
    return <span className="text-xs text-muted-foreground">Ingen sak funnet</span>;
  }
  const label = redditRelatedIssueLinkLabel(row);
  return (
    <PublicSiteLink
      href={routes.sak(row.relatedIssueId)}
      className={cn(tapLinkClass, 'text-xs font-medium')}
    >
      {label}
    </PublicSiteLink>
  );
}

function RedditSakBlock({ row }: { row: OppfangetRedditRow }) {
  return (
    <div className="mt-1 text-xs">
      <span className="font-medium text-muted-foreground">Sak </span>
      <RedditRelatedIssueCell row={row} />
    </div>
  );
}

function RedditTitleCell({ row, desktopTable = false }: { row: OppfangetRedditRow; desktopTable?: boolean }) {
  return (
    <div className="min-w-0 space-y-1">
      <RedditSubredditBadge subreddit={row.subreddit} />
      <a
        href={row.url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          'block min-w-0 font-medium text-brand hover:underline',
          desktopTable ? 'line-clamp-2 break-normal hyphens-auto' : 'line-clamp-3 break-words',
        )}
      >
        {row.title}
        <ExternalLink className="ml-1 inline h-3.5 w-3.5 shrink-0 align-text-bottom" aria-hidden />
      </a>
      <p className="text-xs text-muted-foreground">{OPPFANGET_DISPLAY_TYPE_LABELS.reddit}</p>
      <RedditEngagementMeta row={row} />
      <RedditSakBlock row={row} />
    </div>
  );
}

function OppfangetRedditDesktopCard({
  row,
  topicSnapshot,
  devPreview,
}: {
  row: OppfangetRedditRow;
  topicSnapshot?: ResearchTopicSnapshot | null;
  devPreview?: string;
}) {
  return (
    <li className="rounded-xl border border-border bg-card p-3 text-sm shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <RedditSubredditBadge subreddit={row.subreddit} />
        <p className="text-xs text-muted-foreground">{redditSnapshotUpdatedLabel(row.snapshotAt)}</p>
      </div>
      <RedditTitleCell row={row} />
      <RedditEngagementMeta row={row} />
      <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
        <div>
          <p className="font-medium text-muted-foreground">Sak</p>
          <div className="mt-0.5">
            <RedditRelatedIssueCell row={row} />
          </div>
        </div>
        <div>
          <p className="font-medium text-muted-foreground">Koblinger</p>
          <div className="mt-1 space-y-2">
            <ResearchOppfangetRedditRelatedNav
              signalId={row.id}
              researchTopicId={topicSnapshot?.topicId}
              devPreview={devPreview}
            />
            <ResearchTopicUseFindingButton
              sourceKind="reddit"
              redditSignalId={row.id}
              title={row.title}
              initialSnapshot={topicSnapshot}
              compact
            />
          </div>
        </div>
      </div>
    </li>
  );
}

function OppfangetClusterDesktopCard({
  row,
  researchBriefsByCluster,
  researchTopicsByCluster,
  devPreview,
}: {
  row: OppfangetClusterRow;
  researchBriefsByCluster: Record<string, ResearchBriefsByKind>;
  researchTopicsByCluster: Record<string, ResearchTopicSnapshot>;
  devPreview?: string;
}) {
  const sensitiveLabel = row.sensitive
    ? formatSensitiveTemaCell(row.sensitive, row.sensitiveCategory)
    : null;
  const pollLink = oppfangetPollLink(row);

  return (
    <li className="rounded-xl border border-border bg-card p-3 text-sm shadow-sm">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <TitleCell row={row} showTypeMeta />
            <StatusBadge row={row} />
          </div>
          <dl className="grid gap-3 text-xs sm:grid-cols-2 xl:grid-cols-3">
            {row.sources.length > 0 ? (
              <div>
                <dt className="font-medium text-muted-foreground">Kilder</dt>
                <dd className="mt-0.5">
                  <SourcesList row={row} />
                </dd>
              </div>
            ) : null}
            <div>
              <dt className="font-medium text-muted-foreground">Dato</dt>
              <dd className="mt-0.5">
                <DesktopDateLines firstSeenAt={row.firstSeenAt} lastSeenAt={row.lastSeenAt} />
              </dd>
            </div>
            {oppfangetHasScale(row) ? (
              <div>
                <dt className="font-medium text-muted-foreground">Skala</dt>
                <dd className="mt-0.5 break-words">
                  {formatOppfangetScale(row)}
                  {row.scale?.sourceUrl ? <ScaleSourceLink url={row.scale.sourceUrl} /> : null}
                </dd>
              </div>
            ) : null}
            {sensitiveLabel ? (
              <div>
                <dt className="font-medium text-muted-foreground">Sensitivt tema</dt>
                <dd className="mt-0.5">{sensitiveLabel}</dd>
              </div>
            ) : null}
            {pollLink ? (
              <div>
                <dt className="font-medium text-muted-foreground">Åpne</dt>
                <dd className="mt-0.5">
                  <PollLinkCell row={row} />
                </dd>
              </div>
            ) : null}
          </dl>
          <ResearchOppfangetClusterRelatedNav
            clusterId={row.id}
            researchTopicId={researchTopicsByCluster[row.id]?.topicId}
            devPreview={devPreview}
          />
        </div>
        <div className="flex w-full shrink-0 justify-end lg:w-auto lg:min-w-[8.5rem]">
          <ResearchRowActions
            clusterId={row.id}
            variant="table-compact"
            initialBriefsByKind={researchBriefsByCluster[row.id] ?? {}}
          />
        </div>
      </div>
    </li>
  );
}

function RedditMobileCard({
  row,
  topicSnapshot,
  devPreview,
}: {
  row: OppfangetRedditRow;
  topicSnapshot?: ResearchTopicSnapshot | null;
  devPreview?: string;
}) {
  return (
    <li key={row.id} className="rounded-xl border border-border bg-card p-3 text-sm shadow-sm">
      <RedditSubredditBadge subreddit={row.subreddit} />
      <a
        href={row.url}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-1 block min-w-0 font-medium text-brand hover:underline line-clamp-3 break-words"
      >
        {row.title}
        <ExternalLink className="ml-1 inline h-3.5 w-3.5 shrink-0 align-text-bottom" aria-hidden />
      </a>
      <p className="mt-0.5 text-xs text-muted-foreground">{OPPFANGET_DISPLAY_TYPE_LABELS.reddit}</p>
      <RedditEngagementMeta row={row} />
      <dl className="mt-3 space-y-2 text-xs">
        <div>
          <dt className="font-medium text-muted-foreground">Sak</dt>
          <dd className="mt-0.5">
            <RedditRelatedIssueCell row={row} />
          </dd>
        </div>
        <div>
          <dt className="font-medium text-muted-foreground">Oppdatert</dt>
          <dd className="mt-0.5 text-foreground">{redditSnapshotUpdatedLabel(row.snapshotAt)}</dd>
        </div>
        <div>
          <dt className="font-medium text-muted-foreground">Koblinger</dt>
          <dd className="mt-1 space-y-2">
            <ResearchOppfangetRedditRelatedNav
              signalId={row.id}
              researchTopicId={topicSnapshot?.topicId}
              devPreview={devPreview}
            />
            <ResearchTopicUseFindingButton
              sourceKind="reddit"
              redditSignalId={row.id}
              title={row.title}
              initialSnapshot={topicSnapshot}
            />
          </dd>
        </div>
      </dl>
    </li>
  );
}

function TitleCell({
  row,
  showTypeMeta = false,
  desktopTable = false,
}: {
  row: OppfangetClusterRow;
  showTypeMeta?: boolean;
  desktopTable?: boolean;
}) {
  const typeLabel = showTypeMeta ? OPPFANGET_DISPLAY_TYPE_LABELS[row.displayType] : null;
  const confidenceLabel =
    row.confidence != null ? formatOppfangetConfidence(row.confidence) : null;
  const showMeta = Boolean(typeLabel || confidenceLabel);

  return (
    <div className="min-w-0 overflow-hidden" lang={desktopTable ? 'nb' : undefined}>
      <div className="flex min-w-0 items-start gap-1">
        {row.sensitive ? (
          <AlertTriangle
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600"
            aria-label="Sensitivt tema"
          />
        ) : null}
        <Link
          href={routes.adminResearchCluster(row.id)}
          title={row.title}
          className={cn(
            'min-w-0 font-medium text-brand hover:underline',
            desktopTable ? 'line-clamp-2 break-normal hyphens-auto' : 'line-clamp-3 break-words',
          )}
        >
          {row.title}
        </Link>
      </div>
      {showMeta ? (
        <p className="mt-0.5 text-xs text-muted-foreground">
          {typeLabel ? <span className="break-words">{typeLabel}</span> : null}
          {typeLabel && confidenceLabel ? <span aria-hidden> · </span> : null}
          {confidenceLabel ? (
            <span className="whitespace-nowrap">{confidenceLabel}</span>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}

function DesktopDateLines({ firstSeenAt, lastSeenAt }: { firstSeenAt: string; lastSeenAt: string }) {
  return (
    <div className="space-y-1 text-xs">
      <p className="whitespace-nowrap text-muted-foreground">
        <span className="font-medium">Først </span>
        <span className="text-foreground">{formatOppfangetDateTime(firstSeenAt)}</span>
      </p>
      <p className="whitespace-nowrap text-muted-foreground">
        <span className="font-medium">Sist </span>
        <span className="text-foreground">{formatOppfangetDateTime(lastSeenAt)}</span>
      </p>
    </div>
  );
}

function MobileDateLines({ firstSeenAt, lastSeenAt }: { firstSeenAt: string; lastSeenAt: string }) {
  return (
    <div className="space-y-1 text-muted-foreground">
      <p>Først {formatOppfangetDateTime(firstSeenAt)}</p>
      <p>Sist {formatOppfangetDateTime(lastSeenAt)}</p>
    </div>
  );
}

export function OppfangetDesktopTable({
  rows,
  researchBriefsByCluster = {},
  researchTopicsByCluster = {},
  researchTopicsByRedditId = {},
  devPreview,
}: {
  rows: OppfangetRow[];
  adminUserId?: string;
  researchBriefsByCluster?: Record<string, ResearchBriefsByKind>;
  researchTopicsByCluster?: Record<string, ResearchTopicSnapshot>;
  researchTopicsByRedditId?: Record<string, ResearchTopicSnapshot>;
  devPreview?: string;
}) {
  return (
    <ul className="hidden md:flex md:flex-col md:gap-3" aria-label="Oppfanget-liste">
      {rows.map((row) =>
        isOppfangetRedditRow(row) ? (
          <OppfangetRedditDesktopCard
            key={row.id}
            row={row}
            topicSnapshot={researchTopicsByRedditId[row.id]}
            devPreview={devPreview}
          />
        ) : (
          <OppfangetClusterDesktopCard
            key={row.id}
            row={row}
            researchBriefsByCluster={researchBriefsByCluster}
            researchTopicsByCluster={researchTopicsByCluster}
            devPreview={devPreview}
          />
        ),
      )}
    </ul>
  );
}

export function OppfangetMobileCards({
  rows,
  adminUserId,
  researchBriefsByCluster = {},
  researchTopicsByCluster = {},
  researchTopicsByRedditId = {},
  devPreview,
}: {
  rows: OppfangetRow[];
  adminUserId?: string;
  researchBriefsByCluster?: Record<string, ResearchBriefsByKind>;
  researchTopicsByCluster?: Record<string, ResearchTopicSnapshot>;
  researchTopicsByRedditId?: Record<string, ResearchTopicSnapshot>;
  devPreview?: string;
}) {
  return (
    <ul className="space-y-2 md:hidden">
      {rows.map((row) => {
        if (isOppfangetRedditRow(row)) {
          return (
            <RedditMobileCard
              key={row.id}
              row={row}
              topicSnapshot={researchTopicsByRedditId[row.id]}
              devPreview={devPreview}
            />
          );
        }
        const pollLink = oppfangetPollLink(row);
        const sensitiveLabel = row.sensitive
          ? formatSensitiveTemaCell(row.sensitive, row.sensitiveCategory)
          : null;

        return (
          <li key={row.id} className="rounded-xl border border-border bg-card p-3 text-sm shadow-sm">
            <TitleCell row={row} showTypeMeta />
            <div className="mt-2">
              <StatusBadge row={row} />
            </div>
            <dl className="mt-3 space-y-2 text-xs">
              {row.sources.length > 0 ? (
                <div>
                  <dt className="font-medium text-muted-foreground">Kilder</dt>
                  <dd className="mt-0.5">
                    <SourcesList row={row} mobile />
                  </dd>
                </div>
              ) : null}
              <div>
                <dt className="font-medium text-muted-foreground">Dato</dt>
                <dd className="mt-0.5">
                  <MobileDateLines firstSeenAt={row.firstSeenAt} lastSeenAt={row.lastSeenAt} />
                </dd>
              </div>
              {oppfangetHasScale(row) ? (
                <div>
                  <dt className="font-medium text-muted-foreground">Skala</dt>
                  <dd className="mt-0.5 break-words">
                    {formatOppfangetScale(row)}
                    {row.scale?.sourceUrl ? (
                      <ScaleSourceLink url={row.scale.sourceUrl} mobile />
                    ) : null}
                  </dd>
                </div>
              ) : null}
              {sensitiveLabel ? (
                <div>
                  <dt className="font-medium text-muted-foreground">Sensitivt tema</dt>
                  <dd className="mt-0.5">{sensitiveLabel}</dd>
                </div>
              ) : null}
              {pollLink ? (
                <dd className="mt-1">
                  <PollLinkCell row={row} mobile />
                </dd>
              ) : null}
              <div>
                <dt className="font-medium text-muted-foreground">Research</dt>
                <dd className="mt-1">
                  <ResearchRowActions
                    clusterId={row.id}
                    variant="table-compact"
                    initialBriefsByKind={researchBriefsByCluster[row.id] ?? {}}
                  />
                </dd>
              </div>
              <div>
                <dt className="font-medium text-muted-foreground">Koblinger</dt>
                <dd className="mt-1 space-y-2">
                  <ResearchOppfangetClusterRelatedNav
                    clusterId={row.id}
                    researchTopicId={researchTopicsByCluster[row.id]?.topicId}
                    devPreview={devPreview}
                  />
                  <ResearchTopicUseFindingButton
                    sourceKind="cluster"
                    clusterId={row.id}
                    title={row.title}
                    initialSnapshot={researchTopicsByCluster[row.id]}
                  />
                </dd>
              </div>
            </dl>
          </li>
        );
      })}
    </ul>
  );
}
