'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { AdminAnimatedGroup } from '@/components/motion/21st/admin/animated-group';
import { SomeChannelIcon } from '@/components/admin/publishing-studio/some-channel-icon';
import { Input } from '@/components/ui/input';
import {
  SOME_CHANNEL_LABELS,
  type PublishingSomeChannel,
} from '@/lib/admin/publishing-studio/channels';
import {
  SOME_DRAFTS_INBOX_GROUP_COLLAPSE_DEFAULT,
  SOME_DRAFTS_INBOX_GROUP_EXPAND_BATCH,
  SOME_DRAFTS_STATUS_FILTER_LABELS,
  countRenderedSomeDraftCards,
  countSomeDraftsByChannel,
  filterSomeDraftsForInbox,
  firstLineOfSomeDraftBody,
  groupSomeDraftsByChannel,
  platformChipOrderFromDrafts,
  someDraftDisplayStatus,
  someDraftInboxStatusLabel,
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
  'godkjent',
  'scheduled',
  'avvist',
];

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
  const label = someDraftInboxStatusLabel(status);
  const toneInfo =
    status === 'til_godkjenning' ||
    status === 'godkjent' ||
    status === 'scheduled';
  return (
    <span
      className={cn(
        'inline-flex max-w-full shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-medium leading-tight',
        toneInfo
          ? 'border-brand/30 bg-brand/10 text-brand'
          : 'border-border bg-muted/80 text-muted-foreground',
      )}
    >
      {label}
    </span>
  );
}

type SomeDraftCardProps = {
  draft: SomeDraftRow;
  selected: boolean;
  onSelect: (draft: SomeDraftRow) => void;
  showChannel?: boolean;
};

function SomeDraftCard({ draft, selected, onSelect, showChannel = false }: SomeDraftCardProps) {
  const preview = firstLineOfSomeDraftBody(draft);
  const source = someDraftSourceLabel(draft);
  const updated = formatDraftTimestamp(draft.updatedAt);

  return (
    <article
      data-testid={`some-drafts-card-${draft.id}`}
      className={cn(
        'scroll-mt-28 rounded-lg border bg-card text-sm shadow-sm transition-colors',
        selected ? 'border-brand/50 bg-brand/5 ring-1 ring-brand/20' : 'border-border',
      )}
    >
      <button
        type="button"
        className={cn('flex w-full min-h-[4.5rem] flex-col justify-center gap-0.5 px-3 py-2 text-left', 'hover:bg-muted/30')}
        onClick={() => onSelect(draft)}
      >
        <span className="line-clamp-1 font-medium text-foreground">{source}</span>
        <span className="line-clamp-1 text-xs text-muted-foreground">{preview}</span>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
          {showChannel ? (
            <>
              <span>{SOME_CHANNEL_LABELS[draft.channel]}</span>
              <span aria-hidden>·</span>
            </>
          ) : null}
          <CompactStatusPill draft={draft} />
          <span aria-hidden>·</span>
          <time dateTime={draft.updatedAt}>{updated}</time>
        </span>
      </button>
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
  const [perChannelVisible, setPerChannelVisible] = useState<
    Partial<Record<PublishingSomeChannel, number>>
  >({});
  const [collapsedChannels, setCollapsedChannels] = useState<Set<PublishingSomeChannel>>(
    () => new Set(),
  );

  const platformChipChannels = useMemo(() => platformChipOrderFromDrafts(drafts), [drafts]);

  const channelCounts = useMemo(
    () => countSomeDraftsByChannel(drafts, query, statusFilter),
    [drafts, query, statusFilter],
  );

  const filtered = useMemo(
    () => filterSomeDraftsForInbox(drafts, query, platformFilter, statusFilter),
    [drafts, platformFilter, query, statusFilter],
  );

  const groups = useMemo(() => groupSomeDraftsByChannel(filtered), [filtered]);

  const visibleCardCount = useMemo(
    () =>
      countRenderedSomeDraftCards({
        filteredDrafts: filtered,
        platformFilter,
        groups,
        perChannelVisible,
        collapsedChannels,
      }),
    [collapsedChannels, filtered, groups, perChannelVisible, platformFilter],
  );

  const alleChannelCount = drafts.length;

  return (
    <section className={cn('min-w-0 space-y-2', className)} data-testid="some-drafts-inbox">
      {headerSlot}

      <div
        className="sticky top-0 z-20 -mx-1 space-y-1.5 border-b border-border bg-background/95 px-1 pb-2 pt-0.5 backdrop-blur supports-[backdrop-filter]:bg-background/85"
        data-testid="some-drafts-sticky-filters"
      >
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            data-testid="some-drafts-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Søk utkast …"
            className="min-h-10 pl-8 text-sm"
            aria-label="Søk i SoMe-utkast"
          />
        </div>
        <div
          className="flex gap-1.5 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="toolbar"
          aria-label="Filtrer på kanal"
        >
          <button
            type="button"
            data-testid="some-drafts-filter-platform-alle"
            className={cn(
              'shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium min-h-8',
              platformFilter === 'alle'
                ? 'border-brand bg-brand/10 text-brand'
                : 'border-border bg-card text-muted-foreground',
            )}
            aria-pressed={platformFilter === 'alle'}
            onClick={() => setPlatformFilter('alle')}
          >
            Alle kanaler ({alleChannelCount})
          </button>
          {platformChipChannels.map((platform) => {
            const active = platformFilter === platform;
            const count = channelCounts[platform] ?? 0;
            return (
              <button
                key={platform}
                type="button"
                data-testid={`some-drafts-filter-platform-${platform}`}
                className={cn(
                  'shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium min-h-8',
                  active
                    ? 'border-brand bg-brand/10 text-brand'
                    : 'border-border bg-card text-muted-foreground',
                )}
                aria-pressed={active}
                onClick={() => setPlatformFilter(platform)}
              >
                {SOME_CHANNEL_LABELS[platform]} ({count})
              </button>
            );
          })}
        </div>
        <div
          className="flex gap-1.5 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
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
                  'shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium min-h-8',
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
        <p className="text-[11px] text-muted-foreground" data-testid="some-drafts-counter">
          {filtered.length === 0
            ? 'Ingen utkast matcher filteret.'
            : `Viser ${visibleCardCount} av ${filtered.length}`}
        </p>
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-8 text-center text-sm text-muted-foreground">
          Ingen SoMe-utkast å vise. Opprett et nytt eller juster søk og filtre.
        </p>
      ) : platformFilter !== 'alle' ? (
        <AdminAnimatedGroup list className="space-y-1.5">
          {filtered.map((draft) => (
            <SomeDraftCard
              key={draft.id}
              draft={draft}
              selected={selectedId === draft.id}
              onSelect={onSelect}
              showChannel
            />
          ))}
        </AdminAnimatedGroup>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => {
            const collapsed = collapsedChannels.has(group.channel);
            const visibleLimit =
              perChannelVisible[group.channel] ?? SOME_DRAFTS_INBOX_GROUP_COLLAPSE_DEFAULT;
            const { visible, hiddenCount, canShowFewer } = visibleDraftsInGroup(
              group.drafts,
              visibleLimit,
            );
            return (
              <section
                key={group.channel}
                aria-labelledby={`some-drafts-group-${group.channel}`}
                data-testid={`some-drafts-group-${group.channel}`}
                data-group-collapsed={collapsed ? 'true' : 'false'}
                data-group-visible-limit={String(visibleLimit)}
              >
                <header
                  id={`some-drafts-group-${group.channel}`}
                  className="mb-1.5 flex items-center gap-1"
                >
                  <button
                    type="button"
                    className="flex min-h-9 flex-1 items-center gap-2 rounded-lg px-1 text-left hover:bg-muted/40"
                    aria-expanded={!collapsed}
                    data-testid={`some-drafts-toggle-group-${group.channel}`}
                    onClick={() => {
                      setCollapsedChannels((prev) => {
                        const next = new Set(prev);
                        if (next.has(group.channel)) next.delete(group.channel);
                        else next.add(group.channel);
                        return next;
                      });
                    }}
                  >
                    <SomeChannelIcon channel={group.channel} size="sm" />
                    <h4 className="text-sm font-semibold text-foreground">
                      {group.label}{' '}
                      <span className="font-normal text-muted-foreground">({group.drafts.length})</span>
                    </h4>
                    <ChevronDown
                      className={cn(
                        'ml-auto size-4 text-muted-foreground transition-transform',
                        collapsed && '-rotate-90',
                      )}
                      aria-hidden
                    />
                  </button>
                </header>
                {!collapsed ? (
                  <>
                    <AdminAnimatedGroup list className="space-y-1.5">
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
                        className="mt-1 min-h-10 w-full rounded-lg text-sm font-medium text-brand hover:bg-muted/40"
                        data-testid={`some-drafts-vis-flere-${group.channel}`}
                        onClick={() => {
                          setPerChannelVisible((prev) => ({
                            ...prev,
                            [group.channel]:
                              (prev[group.channel] ?? SOME_DRAFTS_INBOX_GROUP_COLLAPSE_DEFAULT) +
                              SOME_DRAFTS_INBOX_GROUP_EXPAND_BATCH,
                          }));
                        }}
                      >
                        Vis flere ({hiddenCount})
                      </button>
                    ) : null}
                    {canShowFewer && hiddenCount === 0 ? (
                      <button
                        type="button"
                        className="mt-1 min-h-10 w-full rounded-lg text-sm font-medium text-muted-foreground hover:bg-muted/40"
                        data-testid={`some-drafts-vis-faerre-${group.channel}`}
                        onClick={() => {
                          setPerChannelVisible((prev) => {
                            const next = { ...prev };
                            delete next[group.channel];
                            return next;
                          });
                        }}
                      >
                        Vis færre
                      </button>
                    ) : null}
                  </>
                ) : null}
              </section>
            );
          })}
        </div>
      )}
    </section>
  );
}