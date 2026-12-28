'use client';

import Link from 'next/link';
import { useCallback, useMemo, useState, useSyncExternalStore, useTransition } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  LayoutList,
  RefreshCw,
} from 'lucide-react';
import {
  EditorialChannelBadge,
  EditorialStatusBadge,
} from '@/components/admin/redaksjonell-kalender/editorial-calendar-badges';
import { EditorialCalendarSidePanel } from '@/components/admin/redaksjonell-kalender/editorial-calendar-side-panel';
import { EditorialCalendarUnscheduledPanel } from '@/components/admin/redaksjonell-kalender/editorial-calendar-unscheduled-panel';
import { formatDayHeading } from '@/lib/admin/redaksjonell-kalender/client-format';
import { EmptyState } from '@/components/dashboard/empty-state';
import { FilterTokenBar } from '@/components/ui/filter-token-bar';
import {
  EDITORIAL_CHANNEL_LABELS,
  EDITORIAL_STATUS_LABELS,
} from '@/lib/admin/redaksjonell-kalender/constants';
import { filterEditorialCalendarItems, itemsInOsloMonth } from '@/lib/admin/redaksjonell-kalender/filter';
import {
  bucketEditorialItemsByOsloWeek,
  groupEditorialItemsByOsloDay,
  weekStartFromOffset,
} from '@/lib/admin/redaksjonell-kalender/group-by-day';
import { formatOsloWeekRangeLabel } from '@/lib/admin/redaksjonell-kalender/oslo-week';
import type {
  EditorialCalendarApiResponse,
  EditorialCalendarChannel,
  EditorialCalendarItem,
  EditorialCalendarStatus,
  EditorialChannelMeta,
} from '@/lib/admin/redaksjonell-kalender/types';
import { buildMonthGrid, dayKey, osloParts } from '@/lib/kalender-events';
import { formatMediumDateTime, formatDate } from '@/lib/format/date';
import { cn } from '@/lib/utils';

const WEEKDAYS = ['Man', 'Tir', 'Ons', 'Tor', 'Fre', 'Lør', 'Søn'] as const;

type ViewMode = 'maned' | 'uke' | 'liste';

function subscribeNarrowViewport(onChange: () => void): () => void {
  const mq = window.matchMedia('(max-width: 767px)');
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}

function narrowViewportSnapshot(): boolean {
  return window.matchMedia('(max-width: 767px)').matches;
}

type EditorialCalendarClientProps = {
  initial: EditorialCalendarApiResponse;
  calendarApi?: string;
  rescheduleApi?: string;
};

function monthTitle(year: number, monthIndex: number): string {
  const date = new Date(Date.UTC(year, monthIndex, 1, 12));
  return formatDate(date, { month: 'long', year: 'numeric' });
}

function ChannelStatusStrip({
  channels,
}: {
  channels: Record<EditorialCalendarChannel, EditorialChannelMeta>;
}) {
  return (
    <ul className="flex flex-wrap gap-2 text-xs text-muted-foreground">
      {(Object.keys(channels) as EditorialCalendarChannel[]).map((key) => {
        const meta = channels[key];
        const label = EDITORIAL_CHANNEL_LABELS[key];
        if (meta.state === 'ok') {
          return (
            <li key={key} className="rounded-full border border-border bg-card px-2.5 py-1">
              {label}: tilkoblet
            </li>
          );
        }
        return (
          <li
            key={key}
            className="rounded-full border border-dashed border-border bg-muted/40 px-2.5 py-1"
          >
            {label}: {meta.message ?? 'Utilgjengelig'}
          </li>
        );
      })}
    </ul>
  );
}

function CalendarItemRow({ item }: { item: EditorialCalendarItem }) {
  const linkProps = item.reviewHrefExternal
    ? { target: '_blank' as const, rel: 'noopener noreferrer' as const }
    : {};

  return (
    <li className="rounded-lg border border-border bg-card p-3">
      <div className="flex flex-wrap items-center gap-2">
        <EditorialChannelBadge channel={item.channel} />
        <EditorialStatusBadge status={item.status} />
        <time className="text-xs text-muted-foreground" dateTime={item.calendarAt}>
          {formatMediumDateTime(item.calendarAt)}
        </time>
      </div>
      <p className="mt-2 text-sm font-medium text-foreground">{item.title}</p>
      {item.subtitle ? (
        <p className="mt-0.5 text-xs text-muted-foreground">{item.subtitle}</p>
      ) : null}
      <Link
        href={item.reviewHref}
        className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-brand hover:underline"
        {...linkProps}
      >
        Åpne for gjennomgang
        {item.reviewHrefExternal ? <ExternalLink className="h-3.5 w-3.5" aria-hidden /> : null}
      </Link>
    </li>
  );
}

export function RedaksjonellKalenderClient({
  initial,
  calendarApi = '/api/admin/redaksjonell-kalender',
  rescheduleApi = '/api/admin/redaksjonell-kalender/reschedule',
}: EditorialCalendarClientProps) {
  const today = osloParts(new Date());
  const todayKey = dayKey(new Date());
  const [data, setData] = useState(initial);
  const [channelFilter, setChannelFilter] = useState<string>('alle');
  const [statusFilter, setStatusFilter] = useState<string>('alle');
  const [search, setSearch] = useState('');
  const narrowViewport = useSyncExternalStore(
    subscribeNarrowViewport,
    narrowViewportSnapshot,
    () => true,
  );
  const [manualViewMode, setManualViewMode] = useState<ViewMode | null>(null);
  const viewMode: ViewMode = manualViewMode ?? (narrowViewport ? 'liste' : 'maned');
  const setViewMode = useCallback((mode: ViewMode) => {
    setManualViewMode(mode);
  }, []);
  const [year, setYear] = useState(today.year);
  const [month, setMonth] = useState(today.month);
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedKey, setSelectedKey] = useState(todayKey);
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const channels: EditorialCalendarChannel[] | 'alle' =
      channelFilter === 'alle' ? 'alle' : [channelFilter as EditorialCalendarChannel];
    const statuses: EditorialCalendarStatus[] | 'alle' =
      statusFilter === 'alle' ? 'alle' : [statusFilter as EditorialCalendarStatus];
    return filterEditorialCalendarItems(data.items, {
      channels,
      statuses,
      query: search,
    });
  }, [channelFilter, data.items, search, statusFilter]);

  const monthItems = useMemo(
    () => itemsInOsloMonth(filtered, year, month),
    [filtered, month, year],
  );

  const listSorted = useMemo(
    () =>
      [...filtered].sort((a, b) => Date.parse(b.calendarAt) - Date.parse(a.calendarAt)),
    [filtered],
  );

  const weekStart = useMemo(
    () => weekStartFromOffset(new Date(), weekOffset),
    [weekOffset],
  );

  const weekBuckets = useMemo(
    () => bucketEditorialItemsByOsloWeek(filtered, weekStart),
    [filtered, weekStart],
  );

  const monthGrid = useMemo(() => buildMonthGrid(year, month), [month, year]);

  const countByDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of monthItems) {
      const key = dayKey(new Date(item.calendarAt));
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [monthItems]);

  const selectedDayItems = useMemo(() => {
    const map = groupEditorialItemsByOsloDay(monthItems);
    return map.get(selectedKey) ?? [];
  }, [monthItems, selectedKey]);

  const planningPool = useMemo(
    () => filtered.filter((item) => item.status === 'utkast' || item.status === 'planlagt'),
    [filtered],
  );

  const reload = useCallback(() => {
    startTransition(async () => {
      setError('');
      const from = new Date();
      from.setDate(from.getDate() - 45);
      const to = new Date();
      to.setDate(to.getDate() + 120);
      const params = new URLSearchParams({
        from: from.toISOString(),
        to: to.toISOString(),
      });
      const res = await fetch(`${calendarApi}?${params.toString()}`);
      const json = (await res.json()) as EditorialCalendarApiResponse & { error?: string };
      if (!res.ok) {
        setError(typeof json.error === 'string' ? json.error : 'Kunne ikke laste kalenderen.');
        return;
      }
      setData(json);
    });
  }, [calendarApi]);

  const handleRescheduled = useCallback((itemId: string, calendarAt: string) => {
    setData((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === itemId
          ? { ...item, calendarAt, status: 'planlagt', schedulePending: false }
          : item,
      ),
    }));
  }, []);

  const handleUnscheduledScheduled = useCallback((itemId: string, calendarAt: string) => {
    setData((prev) => {
      const pending = prev.unscheduledItems.find((row) => row.id === itemId);
      if (!pending) return prev;
      const scheduled: EditorialCalendarItem = {
        ...pending,
        calendarAt,
        status: 'planlagt',
        schedulePending: false,
        subtitle:
          pending.channel === 'some' ? 'Lokalt SoMe-utkast' : 'Lokalt nyhetsbrev-utkast',
      };
      return {
        ...prev,
        unscheduledItems: prev.unscheduledItems.filter((row) => row.id !== itemId),
        items: [...prev.items.filter((row) => row.id !== itemId), scheduled],
      };
    });
  }, []);

  function shiftMonth(delta: number) {
    const next = new Date(Date.UTC(year, month + delta, 1, 12));
    const parts = osloParts(next);
    setYear(parts.year);
    setMonth(parts.month);
  }

  return (
    <div className="space-y-4">
      <ChannelStatusStrip channels={data.channels} />

      <EditorialCalendarUnscheduledPanel
        items={data.unscheduledItems ?? []}
        rescheduleApi={rescheduleApi}
        onScheduled={handleUnscheduledScheduled}
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg border border-border bg-muted/30 p-1">
          {(
            [
              ['maned', 'Måned', CalendarDays],
              ['uke', 'Uke', CalendarDays],
              ['liste', 'Liste', LayoutList],
            ] as const
          ).map(([mode, label, Icon]) => (
            <button
              key={mode}
              type="button"
              className={cn(
                'inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors',
                viewMode === mode
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
              onClick={() => setViewMode(mode)}
            >
              <Icon className="h-4 w-4" aria-hidden />
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-foreground hover:bg-muted/50"
          onClick={reload}
          disabled={pending}
        >
          <RefreshCw className={cn('h-4 w-4', pending && 'animate-spin')} aria-hidden />
          Oppdater
        </button>
      </div>

      <FilterTokenBar
        aria-label="Filtrer kalender"
        leading={
          <label className="relative flex min-h-11 min-w-[12rem] flex-1 items-center">
            <span className="sr-only">Søk</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Søk i tittel…"
              className="h-11 w-full rounded-lg border border-border bg-background pl-3 pr-3 text-sm"
            />
          </label>
        }
        tokens={[
          {
            id: 'kanal',
            label: 'Kanal',
            value: channelFilter,
            onChange: setChannelFilter,
            options: [
              { value: 'alle', label: 'Alle kanaler' },
              ...(['blogg', 'nyhetsbrev', 'some'] as const).map((value) => ({
                value,
                label: EDITORIAL_CHANNEL_LABELS[value],
              })),
            ],
          },
          {
            id: 'status',
            label: 'Status',
            value: statusFilter,
            onChange: setStatusFilter,
            options: [
              { value: 'alle', label: 'Alle statuser' },
              ...(['utkast', 'planlagt', 'publisert'] as const).map((value) => ({
                value,
                label: EDITORIAL_STATUS_LABELS[value],
              })),
            ],
          },
        ]}
      />

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      {viewMode === 'liste' ? (
        <div className="space-y-3">
          {listSorted.length === 0 ? (
            <EmptyState
              title="Ingen treff"
              description="Prøv andre filtre eller oppdater data fra kanalene."
            />
          ) : (
            <ul className="space-y-3">
              {listSorted.map((item) => (
                <CalendarItemRow key={item.id} item={item} />
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {viewMode === 'uke' ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border"
              onClick={() => setWeekOffset((value) => value - 1)}
              aria-label="Forrige uke"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden />
            </button>
            <p className="text-sm font-medium text-foreground">
              {formatOsloWeekRangeLabel(weekStart)}
            </p>
            <button
              type="button"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border"
              onClick={() => setWeekOffset((value) => value + 1)}
              aria-label="Neste uke"
            >
              <ChevronRight className="h-5 w-5" aria-hidden />
            </button>
          </div>
          <WeekGrid buckets={weekBuckets} />
        </div>
      ) : null}

      {viewMode === 'maned' ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_minmax(0,22rem)]">
          <div
            className="min-w-0 rounded-xl border border-border bg-card p-3 sm:p-4"
            data-testid="redaksjonell-kalender-maned"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <button
                type="button"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border"
                onClick={() => shiftMonth(-1)}
                aria-label="Forrige måned"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden />
              </button>
              <h2 className="text-sm font-semibold capitalize text-foreground">
                {monthTitle(year, month)}
              </h2>
              <button
                type="button"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border"
                onClick={() => shiftMonth(1)}
                aria-label="Neste måned"
              >
                <ChevronRight className="h-5 w-5" aria-hidden />
              </button>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-muted-foreground">
              {WEEKDAYS.map((label) => (
                <span key={label} className="py-1">
                  {label}
                </span>
              ))}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-1">
              {monthGrid.map((cell) => {
                const count = countByDay.get(cell.key) ?? 0;
                const selected = cell.key === selectedKey;
                const isToday = cell.key === todayKey;
                return (
                  <button
                    key={cell.key}
                    type="button"
                    data-testid={`redaksjonell-kalender-dag-${cell.key}`}
                    onClick={() => setSelectedKey(cell.key)}
                    className={cn(
                      'flex min-h-11 flex-col items-center justify-center rounded-lg border text-sm transition-colors',
                      !cell.inMonth && 'text-muted-foreground/60',
                      selected
                        ? 'border-brand bg-brand/10 text-foreground'
                        : 'border-transparent hover:border-border hover:bg-muted/40',
                      isToday && !selected && 'ring-1 ring-brand/40',
                    )}
                  >
                    <span>{cell.day}</span>
                    {count > 0 ? (
                      <span className="mt-0.5 text-[10px] font-semibold text-brand">{count}</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="space-y-3">
            <EditorialCalendarSidePanel
              selectedKey={selectedKey}
              items={planningPool.length > 0 ? planningPool : selectedDayItems}
              rescheduleApi={rescheduleApi}
              onRescheduled={handleRescheduled}
            />
            {selectedDayItems.length > 0 ? (
              <ul className="space-y-2">
                {selectedDayItems.map((item) => (
                  <CalendarItemRow key={item.id} item={item} />
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      ) : null}

      <p className="text-xs text-muted-foreground">
        Omplanlegging endrer bare planlagt dato for utkast — ingenting publiseres eller sendes. Sist
        hentet: {formatMediumDateTime(data.fetchedAt)}.
      </p>
    </div>
  );
}

function WeekGrid({
  buckets,
}: {
  buckets: ReturnType<typeof bucketEditorialItemsByOsloWeek>;
}) {
  return (
    <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
      {buckets.map((bucket) => (
        <li
          key={bucket.day.dayKey}
          className="flex min-h-[8rem] flex-col rounded-xl border border-border bg-card p-2"
        >
          <p className="text-xs font-semibold text-muted-foreground">{bucket.day.label}</p>
          <ul className="mt-2 flex flex-1 flex-col gap-2">
            {bucket.items.length === 0 ? (
              <li className="text-xs text-muted-foreground">—</li>
            ) : (
              bucket.items.map((item) => (
                <li key={item.id} className="rounded-md border border-border/80 bg-background p-2">
                  <div className="flex flex-wrap gap-1">
                    <EditorialChannelBadge channel={item.channel} />
                    <EditorialStatusBadge status={item.status} />
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs font-medium text-foreground">
                    {item.title}
                  </p>
                  <Link
                    href={item.reviewHref}
                    className="mt-1 inline-flex text-xs font-medium text-brand hover:underline"
                    {...(item.reviewHrefExternal
                      ? { target: '_blank', rel: 'noopener noreferrer' }
                      : {})}
                  >
                    Åpne
                  </Link>
                </li>
              ))
            )}
          </ul>
        </li>
      ))}
    </ol>
  );
}