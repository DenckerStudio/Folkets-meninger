'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Search } from 'lucide-react';
import { AdminAnimatedGroup } from '@/components/motion/21st/admin/animated-group';
import { SomeChannelIcon } from '@/components/admin/publishing-studio/some-channel-icon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  PUBLISHING_SOME_CHANNELS,
  SOME_CHANNEL_LABELS,
  type PublishingSomeChannel,
} from '@/lib/admin/publishing-studio/channels';
import {
  buildSomeCaseInboxRows,
  caseRowQualityLabel,
  classifyAllSomeDrafts,
  filterCaseInboxRows,
  pickPrimaryDraftForCase,
  superficialDraftIdsToArchive,
  visibleCaseRowSlice,
  SOME_CASE_INBOX_VISIBLE_BATCH,
  SOME_CASE_INBOX_VISIBLE_DEFAULT,
  type SomeCaseInboxRow,
} from '@/lib/admin/publishing-studio/some-case-inbox';
import {
  SOME_DRAFTS_STATUS_FILTER_LABELS,
  countSomeDraftsByChannel,
  filterSomeDraftsForInbox,
  platformChipOrderFromDrafts,
  type SomeDraftsPlatformFilter,
  type SomeDraftsStatusFilter,
} from '@/lib/admin/publishing-studio/some-drafts-inbox';
import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';
import { cn } from '@/lib/utils';

const STATUS_CHIP_ORDER: SomeDraftsStatusFilter[] = [
  'alle',
  'draft',
  'til_godkjenning',
  'godkjent',
  'scheduled',
  'avvist',
];

function caseRowTestId(caseKey: string): string {
  const slug = caseKey.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');
  return `some-case-inbox-row-${slug || 'ukjent'}`;
}

function channelsOnRow(row: SomeCaseInboxRow): PublishingSomeChannel[] {
  return PUBLISHING_SOME_CHANNELS.filter((ch) => row.draftsByChannel[ch]);
}

type SomeCaseInboxRowCardProps = {
  row: SomeCaseInboxRow;
  selectedCaseKey: string | null;
  onSelectCase: (row: SomeCaseInboxRow, primary: SomeDraftRow) => void;
};

function SomeCaseInboxRowCard({ row, selectedCaseKey, onSelectCase }: SomeCaseInboxRowCardProps) {
  const primary = pickPrimaryDraftForCase(row);
  if (!primary) return null;

  const quality = caseRowQualityLabel(row);
  const channels = channelsOnRow(row);
  const selected = selectedCaseKey === row.caseKey;

  return (
    <article
      data-testid={caseRowTestId(row.caseKey)}
      data-some-case-key={row.caseKey}
      className={cn(
        'rounded-lg border bg-card text-sm shadow-sm transition-colors',
        selected ? 'border-brand/50 bg-brand/5 ring-1 ring-brand/20' : 'border-border',
      )}
    >
      <button
        type="button"
        data-testid={`some-drafts-card-${primary.id}`}
        className="flex w-full min-h-[3.25rem] flex-col justify-center gap-0.5 px-3 py-1 text-left hover:bg-muted/30"
        onClick={() => onSelectCase(row, primary)}
      >
        <span className="line-clamp-1 font-medium text-foreground">{row.displayTitle}</span>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1" aria-label="Kanaler">
            {channels.map((channel) => (
              <SomeChannelIcon key={channel} channel={channel} size="sm" />
            ))}
          </span>
          <span aria-hidden>·</span>
          <span className={cn(quality.label === 'Klar' ? 'text-brand' : 'text-amber-800 dark:text-amber-200')}>
            {quality.label}
            {quality.detail ? ` — ${quality.detail}` : ''}
          </span>
          {row.threadPartsCount > 0 ? (
            <>
              <span aria-hidden>·</span>
              <span>
                {row.threadPartsCount} tråd{row.threadPartsCount === 1 ? '' : 'deler'}
              </span>
            </>
          ) : null}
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
  onArchiveWeakDrafts?: (ids: string[]) => Promise<void>;
  archiveBusy?: boolean;
  archiveBelowList?: boolean;
};

export function SomeDraftsInbox({
  drafts,
  selectedId,
  onSelect,
  headerSlot,
  className,
  onArchiveWeakDrafts,
  archiveBusy = false,
  archiveBelowList = true,
}: SomeDraftsInboxProps) {
  const [archiveConfirmIds, setArchiveConfirmIds] = useState<string[] | null>(null);
  const [query, setQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState<SomeDraftsPlatformFilter>('alle');
  const [statusFilter, setStatusFilter] = useState<SomeDraftsStatusFilter>('alle');
  const [showHidden, setShowHidden] = useState(false);
  const [visibleCaseCount, setVisibleCaseCount] = useState(SOME_CASE_INBOX_VISIBLE_DEFAULT);

  const selectedCaseKey = useMemo(() => {
    if (!selectedId) return null;
    const draft = drafts.find((d) => d.id === selectedId);
    if (!draft) return null;
    return draft.caseKey?.trim() || null;
  }, [drafts, selectedId]);

  const activeDrafts = useMemo(
    () => drafts.filter((d) => d.workflowStatus !== 'avvist'),
    [drafts],
  );
  const { classifications } = useMemo(() => classifyAllSomeDrafts(activeDrafts), [activeDrafts]);

  const { rows: caseRows, superficialCount } = useMemo(
    () => buildSomeCaseInboxRows(drafts, showHidden, statusFilter),
    [drafts, showHidden, statusFilter],
  );

  const filteredRows = useMemo(
    () => filterCaseInboxRows(caseRows, query, platformFilter, statusFilter),
    [caseRows, platformFilter, query, statusFilter],
  );

  const { visible, hiddenCount, canShowFewer } = useMemo(
    () => visibleCaseRowSlice(filteredRows, visibleCaseCount),
    [filteredRows, visibleCaseCount],
  );

  const platformChipChannels = useMemo(() => platformChipOrderFromDrafts(drafts), [drafts]);

  const channelCounts = useMemo(
    () => countSomeDraftsByChannel(drafts, query, statusFilter),
    [drafts, query, statusFilter],
  );

  const weakIds = useMemo(
    () => superficialDraftIdsToArchive(drafts, classifications),
    [classifications, drafts],
  );

  const visibleDraftCount = useMemo(() => {
    return filteredRows.reduce((sum, row) => {
      const visibleDrafts = row.allDrafts.filter((d) => {
        const byFilter = filterSomeDraftsForInbox([d], query, platformFilter, statusFilter);
        if (byFilter.length === 0) return false;
        if (showHidden) return true;
        return !classifications.get(d.id)?.superficial;
      });
      return sum + visibleDrafts.length;
    }, 0);
  }, [classifications, filteredRows, platformFilter, query, showHidden, statusFilter]);

  const handleSelectCase = (row: SomeCaseInboxRow, primary: SomeDraftRow) => {
    onSelect(primary);
  };

  return (
    <section className={cn('min-w-0 space-y-2', className)} data-testid="some-drafts-inbox">
      {headerSlot}

      <div
        className="sticky top-[var(--header-height,3rem)] z-20 -mx-1 space-y-1 border-b border-border bg-background/95 px-1 pb-1.5 pt-0 backdrop-blur supports-[backdrop-filter]:bg-background/85 max-md:top-0"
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
            className="min-h-9 pl-8 text-sm"
            aria-label="Søk i SoMe-utkast"
          />
        </div>
        <div
          className="flex gap-1 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="toolbar"
          aria-label="Filtrer på kanal"
        >
          <button
            type="button"
            data-testid="some-drafts-filter-platform-alle"
            className={cn(
              'shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium min-h-8',
              platformFilter === 'alle'
                ? 'border-brand bg-brand/10 text-brand'
                : 'border-border bg-card text-muted-foreground',
            )}
            aria-pressed={platformFilter === 'alle'}
            onClick={() => setPlatformFilter('alle')}
          >
            Alle ({drafts.length})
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
                  'shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium min-h-8',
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
          className="flex gap-1 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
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
                  'shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium min-h-8',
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
          {filteredRows.length === 0
            ? 'Ingen saker matcher filteret.'
            : `Viser ${visible.length} av ${filteredRows.length} saker · ${visibleDraftCount} utkast`}
          {superficialCount > 0 ? (
            <>
              {' · '}
              <button
                type="button"
                className="font-medium text-brand hover:underline"
                data-testid="some-drafts-toggle-hidden"
                onClick={() => setShowHidden((v) => !v)}
              >
                {showHidden ? 'Skjul svake' : `Vis skjulte (${superficialCount})`}
              </button>
            </>
          ) : null}
        </p>
      </div>

      {filteredRows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-muted/20 px-4 py-8 text-center text-sm text-muted-foreground">
          Ingen SoMe-utkast å vise. Opprett et nytt eller juster søk og filtre.
        </p>
      ) : (
        <>
          <AdminAnimatedGroup list className="space-y-1" data-testid="some-case-inbox-list">
            {visible.map((row) => (
              <SomeCaseInboxRowCard
                key={row.caseKey}
                row={row}
                selectedCaseKey={selectedCaseKey}
                onSelectCase={handleSelectCase}
              />
            ))}
          </AdminAnimatedGroup>
          {hiddenCount > 0 ? (
            <button
              type="button"
              className="min-h-10 w-full rounded-lg text-sm font-medium text-brand hover:bg-muted/40"
              data-testid="some-case-inbox-vis-flere"
              onClick={() =>
                setVisibleCaseCount((c) => c + SOME_CASE_INBOX_VISIBLE_BATCH)
              }
            >
              Vis mer ({hiddenCount})
            </button>
          ) : null}
          {canShowFewer && hiddenCount === 0 ? (
            <button
              type="button"
              className="min-h-10 w-full rounded-lg text-sm text-muted-foreground hover:bg-muted/40"
              data-testid="some-case-inbox-vis-faerre"
              onClick={() => setVisibleCaseCount(SOME_CASE_INBOX_VISIBLE_DEFAULT)}
            >
              Vis færre
            </button>
          ) : null}
          {!archiveBelowList && weakIds.length > 0 && onArchiveWeakDrafts ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-9 w-full text-xs"
              disabled={archiveBusy}
              data-testid="some-drafts-archive-weak"
              onClick={() => setArchiveConfirmIds(weakIds)}
            >
              Arkiver svake utkast ({weakIds.length})
            </Button>
          ) : null}
        </>
      )}

      {archiveBelowList && weakIds.length > 0 && onArchiveWeakDrafts ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-9 w-full text-xs"
          disabled={archiveBusy}
          data-testid="some-drafts-archive-weak"
          onClick={() => setArchiveConfirmIds(weakIds)}
        >
          Arkiver svake utkast ({weakIds.length})
        </Button>
      ) : null}

      <Dialog
        open={archiveConfirmIds !== null}
        onClose={() => setArchiveConfirmIds(null)}
        title="Arkiver svake utkast?"
        description={`${archiveConfirmIds?.length ?? 0} utkast settes til avvist (utkast eller venter godkjenning). Ingenting slettes permanent, og du kan angre etterpå.`}
        size="md"
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" className="min-h-11" onClick={() => setArchiveConfirmIds(null)}>
              Avbryt
            </Button>
            <Button
              type="button"
              className="min-h-11"
              disabled={archiveBusy}
              onClick={() => {
                const ids = archiveConfirmIds ?? [];
                setArchiveConfirmIds(null);
                void onArchiveWeakDrafts?.(ids);
              }}
            >
              Arkiver {archiveConfirmIds?.length ?? 0} utkast
            </Button>
          </div>
        }
      >
        <p className="text-sm text-muted-foreground">
          Godkjente og planlagte utkast inkluderes ikke. Eksisterende saker oppdateres med en gang.
        </p>
      </Dialog>
    </section>
  );
}