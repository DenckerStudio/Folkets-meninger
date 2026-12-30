'use client';

import { useMemo, useState, type ComponentProps, type ReactNode } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { AdminAnimatedGroup } from '@/components/motion/21st/admin/animated-group';
import { SomeChannelIcon } from '@/components/admin/publishing-studio/some-channel-icon';
import { WorkflowStatusBadge } from '@/components/admin/publishing-studio/workflow-status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  PUBLISHING_STUDIO_UI_SOME_CHANNELS,
  SOME_CHANNEL_LABELS,
  type PublishingSomeChannel,
} from '@/lib/admin/publishing-studio/channels';
import { workflowStatusBadge } from '@/lib/admin/publishing-studio/draft-state';
import {
  SOME_DRAFTS_STATUS_FILTER_LABELS,
  filterSomeDraftsForInbox,
  firstLineOfSomeDraftBody,
  groupSomeDraftsByChannel,
  someDraftDisplayStatus,
  someDraftSourceLabel,
  visibleDraftsInGroup,
  type SomeDraftsPlatformFilter,
  type SomeDraftsStatusFilter,
} from '@/lib/admin/publishing-studio/some-drafts-inbox';
import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';
import { formatDateTime } from '@/lib/format/date';
import { cn } from '@/lib/utils';

const STATUS_CHIP_ORDER: SomeDraftsStatusFilter[] = [
  'alle',
  'draft',
  'til_godkjenning',
  'scheduled',
  'avvist',
];

const PLATFORM_CHIP_ORDER: SomeDraftsPlatformFilter[] = ['alle', ...PUBLISHING_STUDIO_UI_SOME_CHANNELS];

function formatDraftTimestamp(iso: string): string {
  return formatDateTime(iso, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function CompactStatusPill({ draft }: { draft: SomeDraftRow }) {
  const status = someDraftDisplayStatus(draft);
  const badge = workflowStatusBadge(status);
  return (
    <span
      className={cn(
        'inline-flex max-w-full shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-medium leading-tight',
        badge.tone === 'info'
          ? 'border-brand/30 bg-brand/10 text-brand'
          : 'border-border bg-muted/80 text-muted-foreground',
      )}
      title={badge.description}
    >
      {badge.label}
    </span>
  );
}

type SomeDraftCardProps = {
  draft: SomeDraftRow;
  selected: boolean;
  onSelect: (draft: SomeDraftRow) => void;
};

function SomeDraftCard({ draft, selected, onSelect }: SomeDraftCardProps) {
  const preview = firstLineOfSomeDraftBody(draft);
  const source = someDraftSourceLabel(draft);
  const updated = formatDraftTimestamp(draft.updatedAt);
  const fullText =
    [...draft.threadParts]
      .sort((a, b) => a.partIndex - b.partIndex)
      .map((p) => p.bodyText.trim())
      .filter(Boolean)
      .join('\n\n') ||
    draft.bodyText.trim() ||
    'Tomt utkast';

  return (
    <article
      data-testid={`some-drafts-card-${draft.id}`}
      className={cn(
        'rounded-xl border bg-card text-sm shadow-sm transition-colors',
        selected ? 'border-brand/50 bg-brand/5 ring-1 ring-brand/20' : 'border-border',
      )}
    >
      <button
        type="button"
        className={cn(
          'flex w-full min-h-11 gap-3 px-3 py-3 text-left',
          'hover:bg-muted/30',
        )}
        onClick={() => onSelect(draft)}
      >
        <SomeChannelIcon channel={draft.channel} className="mt-0.5" />
        <span className="min-w-0 flex-1 space-y-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-foreground">{SOME_CHANNEL_LABELS[draft.channel]}</span>
            <CompactStatusPill draft={draft} />
          </span>
          <span className="block line-clamp-1 text-foreground">{preview}</span>
          <span className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
            <span className="truncate max-w-[14rem]">{source}</span>
            <span aria-hidden>·</span>
            <time dateTime={draft.updatedAt}>{updated}</time>
          </span>
        </span>
        <ChevronDown className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden />
      </button>
      <details className="border-t border-border/80 px-3 pb-3 pt-1 text-sm">
        <summary className="cursor-pointer min-h-11 list-none py-2 text-xs font-medium text-brand [&::-webkit-details-marker]:hidden">
          Vis full tekst og detaljer
        </summary>
        <div className="space-y-3 pt-1">
          <p className="whitespace-pre-wrap text-sm text-foreground">{fullText}</p>
          {draft.linkUrl ? (
            <p className="text-xs text-muted-foreground break-all">
              Lenke:{' '}
              <a href={draft.linkUrl} className="text-brand underline-offset-2 hover:underline">
                {draft.linkUrl}
              </a>
            </p>
          ) : null}
          {draft.hashtags.length > 0 ? (
            <p className="text-xs text-muted-foreground">{draft.hashtags.join(' ')}</p>
          ) : null}
          <WorkflowStatusBadge
            status={someDraftDisplayStatus(draft)}
            scheduledAt={draft.scheduledAt}
          />
          <Button
            type="button"
            variant="secondary"
            className="min-h-11 w-full sm:w-auto"
            onClick={() => onSelect(draft)}
          >
            Rediger i panelet
          </Button>
        </div>
      </details>
    </article>
  );
}

export type SomeDraftsInboxProps = {
  drafts: SomeDraftRow[];
  selectedId: string | null;
  onSelect: (draft: SomeDraftRow) => void;
  headerSlot?: ReactNode;
  className?: string;
};

export function SomeDraftsInbox({
  drafts,
  selectedId,
  onSelect,
  headerSlot,
  className,
}: SomeDraftsInboxProps) {
  const [query, setQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState<SomeDraftsPlatformFilter>('alle');
  const [statusFilter, setStatusFilter] = useState<SomeDraftsStatusFilter>('alle');
  const [expandedGroups, setExpandedGroups] = useState<Partial<Record<PublishingSomeChannel, boolean>>>(
    {},
  );

  const filtered = useMemo(
    () => filterSomeDraftsForInbox(drafts, query, platformFilter, statusFilter),
    [drafts, platformFilter, query, statusFilter],
  );

  const groups = useMemo(() => groupSomeDraftsByChannel(filtered), [filtered]);

  return (
    <MotionSafeSection className={cn('min-w-0 space-y-3', className)} data-testid="some-drafts-inbox">
      {headerSlot}

      <div className="sticky top-0 z-20 -mx-1 space-y-2 border-b border-border bg-background/95 px-1 pb-3 pt-1 backdrop-blur supports-[backdrop-filter]:bg-background/85">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            data-testid="some-drafts-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Søk i utkast (tekst, sak, lenke …)"
            className="min-h-11 pl-9"
            aria-label="Søk i SoMe-utkast"
          />
        </div>
        <div
          className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="toolbar"
          aria-label="Filtrer på kanal"
        >
          {PLATFORM_CHIP_ORDER.map((platform) => {
            const active = platformFilter === platform;
            const label = platform === 'alle' ? 'Alle kanaler' : SOME_CHANNEL_LABELS[platform];
            return (
              <button
                key={platform}
                type="button"
                data-testid={
                  platform === 'alle' ? 'some-drafts-filter-platform-alle' : `some-drafts-filter-platform-${platform}`
                }
                className={cn(
                  'shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium min-h-9',
                  active
                    ? 'border-brand bg-brand/10 text-brand'
                    : 'border-border bg-card text-muted-foreground',
                )}
                aria-pressed={active}
                onClick={() => setPlatformFilter(platform)}
              >
                {label}
              </button>
            );
          })}
        </div>
        <div
          className="flex gap-2 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="toolbar"
          aria-label="Filtrer på status"
        >
          {STATUS_CHIP_ORDER.map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                data-testid={
                  status === 'alle' ? 'some-drafts-filter-status-alle' : `some-drafts-filter-status-${status}`
                }
                className={cn(
                  'shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium min-h-9',
                  active
                    ? 'border-brand bg-brand/10 text-brand'
                    : 'border-border bg-card text-muted-foreground',
                )}
                aria-pressed={active}
                onClick={() => setStatusFilter(status)}
              >
                {SOME_DRAFTS_STATUS_FILTER_LABELS[status]}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">
          {filtered.length === 0
            ? 'Ingen utkast matcher filteret.'
            : `${filtered.length} utkast vist · grupper etter kanal`}
        </p>
      </div>

      {groups.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-8 text-center text-sm text-muted-foreground">
          Ingen SoMe-utkast å vise. Opprett et nytt eller juster søk og filtre.
        </p>
      ) : (
        <div className="space-y-6">
          {groups.map((group) => {
            const expanded = expandedGroups[group.channel] ?? false;
            const { visible, hiddenCount } = visibleDraftsInGroup(group.drafts, expanded);
            return (
              <section
                key={group.channel}
                aria-labelledby={`some-drafts-group-${group.channel}`}
                data-testid={`some-drafts-group-${group.channel}`}
                data-group-expanded={expanded ? 'true' : 'false'}
              >
                <header
                  id={`some-drafts-group-${group.channel}`}
                  className="mb-2 flex items-center gap-2"
                >
                  <SomeChannelIcon channel={group.channel} size="md" />
                  <h4 className="text-sm font-semibold text-foreground">
                    {group.label}{' '}
                    <span className="font-normal text-muted-foreground">({group.drafts.length})</span>
                  </h4>
                </header>
                <AdminAnimatedGroup list className="space-y-2">
                  {visible.map((draft) => (
                    <SomeDraftCard
                      key={draft.id}
                      draft={draft}
                      selected={selectedId === draft.id}
                      onSelect={onSelect}
                    />
                  ))}
                </AdminAnimatedGroup>
                {hiddenCount > 0 ? (
                  <button
                    type="button"
                    className="mt-2 min-h-11 w-full rounded-lg text-sm font-medium text-brand hover:bg-muted/40"
                    data-testid={`some-drafts-vis-flere-${group.channel}`}
                    onClick={() => {
                      setExpandedGroups((prev) => ({ ...prev, [group.channel]: true }));
                    }}
                  >
                    Vis flere ({hiddenCount})
                  </button>
                ) : null}
              </section>
            );
          })}
        </div>
      )}
    </MotionSafeSection>
  );
}

function MotionSafeSection({ className, children, ...props }: ComponentProps<'section'>) {
  return (
    <section className={className} {...props}>
      {children}
    </section>
  );
}