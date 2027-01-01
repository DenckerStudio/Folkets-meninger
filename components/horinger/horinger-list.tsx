'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Calendar, ChevronDown, Search } from 'lucide-react';
import type { StortingetHoring } from '@/lib/stortinget-horinger';
import {
  compareHoringerByInnspillDeadline,
  compareHoringerByStartDateDesc,
  formatStortingetDateTime,
  isHoringInnspillDeadlineWithinDays,
  getHoringStatusKind,
  getHoringSubtitle,
  getHoringTitle,
  sortHoringer,
  summarizeHoringer,
} from '@/lib/stortinget-horinger';
import {
  applyHoringStatusFilterToSearchParams,
  HORING_STATUS_FILTER_ALL,
  HORING_STATUS_FILTER_OPEN,
  HORING_STATUS_FILTER_PARAM,
  type HoringStatusFilter,
  parseHoringStatusFilterParam,
  resolveDefaultHoringStatusFilter,
} from '@/lib/horinger/status-filter';
import { VisFlereListFooter } from '@/components/dashboard/vis-flere-list-footer';
import { EmptyState } from '@/components/dashboard/empty-state';
import { dashboardControlClass, dashboardSearchClass } from '@/components/dashboard/filter-field';
import { HearingDeadline, HearingStatus } from '@/components/horinger/hearing-status';
import { getHearingDisplay } from '@/lib/horinger/display';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { useDashboardListPagination } from '@/hooks/use-dashboard-list-pagination';
import { routes } from '@/lib/routes';

type HoringerListProps = {
  hearings: StortingetHoring[];
};

type SortOption = 'relevant' | 'frist' | 'nyeste';
type DeadlineFilter = 'Alle frister' | 'Frist innen 7 dager';

export default function HoringerList({ hearings }: HoringerListProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const statusParam = searchParams.get(HORING_STATUS_FILTER_PARAM);

  const [search, setSearch] = useState('');
  const [committeeFilter, setCommitteeFilter] = useState('Alle departement/komiteer');
  const [sortBy, setSortBy] = useState<SortOption>('relevant');
  const [deadlineFilter, setDeadlineFilter] = useState<DeadlineFilter>('Alle frister');

  const stats = useMemo(() => summarizeHoringer(hearings), [hearings]);

  const parsedStatusFromUrl = useMemo(
    () => parseHoringStatusFilterParam(statusParam, stats.open),
    [statusParam, stats.open],
  );

  const [statusFilter, setStatusFilter] = useState<HoringStatusFilter>(parsedStatusFromUrl);

  useEffect(() => {
    setStatusFilter(parsedStatusFromUrl);
  }, [parsedStatusFromUrl]);

  const replaceStatusInUrl = useCallback(
    (filter: HoringStatusFilter) => {
      const basePath = pathname ?? routes.horinger;
      const nextParams = applyHoringStatusFilterToSearchParams(
        new URLSearchParams(searchParams.toString()),
        filter,
      );
      const qs = nextParams.toString();
      const href = qs ? `${basePath}?${qs}` : basePath;
      router.replace(href, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const setStatusFilterAndUrl = useCallback(
    (filter: HoringStatusFilter) => {
      setStatusFilter(filter);
      replaceStatusInUrl(filter);
    },
    [replaceStatusInUrl],
  );

  const committees = useMemo(() => {
    const set = new Set<string>();
    for (const h of hearings) {
      const name = h.komite?.navn;
      if (name) set.add(name);
    }
    return ['Alle departement/komiteer', ...Array.from(set).sort()];
  }, [hearings]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matched = hearings.filter((hearing) => {
      const title = getHoringTitle(hearing).toLowerCase();
      const subtitle = getHoringSubtitle(hearing)?.toLowerCase() ?? '';
      const komite = hearing.komite?.navn ?? '';
      const kind = getHoringStatusKind(hearing);

      if (statusFilter === HORING_STATUS_FILTER_OPEN && kind !== 'open') return false;
      if (statusFilter === 'Planlagt' && kind !== 'planned') return false;
      if (statusFilter === 'Avholdt' && kind !== 'held') return false;
      if (statusFilter === 'Avlyst' && kind !== 'cancelled') return false;
      if (committeeFilter !== 'Alle departement/komiteer' && komite !== committeeFilter) return false;
      if (deadlineFilter === 'Frist innen 7 dager' && !isHoringInnspillDeadlineWithinDays(hearing, 7)) {
        return false;
      }
      if (q && !title.includes(q) && !subtitle.includes(q) && !komite.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    if (sortBy === 'relevant') return sortHoringer(matched);
    if (sortBy === 'frist') {
      return [...matched].sort((a, b) => compareHoringerByInnspillDeadline(a, b));
    }
    return [...matched].sort(compareHoringerByStartDateDesc);
  }, [hearings, search, statusFilter, committeeFilter, sortBy, deadlineFilter]);

  const filterKey = useMemo(
    () =>
      JSON.stringify([search, statusFilter, committeeFilter, sortBy, deadlineFilter]),
    [search, statusFilter, committeeFilter, sortBy, deadlineFilter],
  );

  const {
    listContainerRef,
    visibleItems,
    hasMore,
    loadMore,
    pageSize,
    totalCount,
  } = useDashboardListPagination(filtered, { filterKey });

  const shownCount = visibleItems.length;

  const defaultStatusFilter = resolveDefaultHoringStatusFilter(stats.open);

  return (
    <>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Høringsstatus">
        {([
          [HORING_STATUS_FILTER_OPEN, 'Aktive', stats.open],
          ['Planlagt', 'Planlagte', stats.planned],
          ['Avholdt', 'Avholdte / utløpt', hearings.filter(h => getHoringStatusKind(h) === 'held').length],
          ['Avlyst', 'Avlyste', hearings.filter(h => getHoringStatusKind(h) === 'cancelled').length],
          [HORING_STATUS_FILTER_ALL, 'Alle', stats.total],
        ] as const).map(([value, label, count]) => (
          <button
            key={value}
            type="button"
            aria-pressed={statusFilter === value}
            onClick={() => setStatusFilterAndUrl(value)}
            className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${statusFilter === value ? 'border-brand/40 bg-brand/10 text-foreground' : 'border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted'}`}
          >
            {label}
            <span className="tabular-nums rounded-md bg-muted px-1.5 py-0.5 text-xs text-foreground">{count}</span>
          </button>
        ))}
      </div>

      <SurfaceCard padded={false} className="grid grid-cols-2 gap-3 p-3 sm:p-4 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
        <div className="relative col-span-2 lg:col-span-1">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
            <Search className="h-4 w-4 text-muted-foreground" aria-hidden />
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Søk i høringer"
            aria-label="Søk i høringer"
            className={dashboardSearchClass()}
          />
        </div>
        <div className="relative">
          <select
            value={deadlineFilter}
            onChange={(e) => setDeadlineFilter(e.target.value as DeadlineFilter)}
            aria-label="Filtrer på frist"
            className={dashboardControlClass()}
          >
            <option>Alle frister</option>
            <option value="Frist innen 7 dager">Frist ≤ 7 dager</option>
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-muted-foreground">
            <ChevronDown className="h-4 w-4" aria-hidden />
          </div>
        </div>
        <div className="relative">
          <select
            value={committeeFilter}
            onChange={(e) => setCommitteeFilter(e.target.value)}
            aria-label="Filtrer på komité"
            className={dashboardControlClass()}
          >
            {committees.map((c) => (
              <option key={c} value={c}>
                {c === 'Alle departement/komiteer' ? 'Alle komiteer' : c}
              </option>
            ))}
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-muted-foreground">
            <ChevronDown className="h-4 w-4" aria-hidden />
          </div>
        </div>
        <div className="relative col-span-2 lg:col-span-1">
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortOption)}
          aria-label="Sorter høringer"
          className={dashboardControlClass()}
        >
          <option value="relevant">Mest relevant</option>
          <option value="frist">Nærmeste frist</option>
          <option value="nyeste">Nyeste først</option>
        </select>
        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-muted-foreground"><ChevronDown className="h-4 w-4" aria-hidden /></div>
        </div>
      </SurfaceCard>

      {totalCount > 0 && !hasMore ? (
        <p className="text-sm text-muted-foreground" aria-live="polite">
          Viser {shownCount} av {totalCount} høringer
          {totalCount !== hearings.length ? ` (filtrert fra ${hearings.length} totalt)` : ''}
        </p>
      ) : null}

      <div ref={listContainerRef} className="grid gap-3">
        {totalCount === 0 ? (
          <EmptyState
            title="Ingen høringer matcher filtrene"
            description="Prøv et annet søk, status eller komité."
            action={
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setStatusFilterAndUrl(defaultStatusFilter);
                  setCommitteeFilter('Alle departement/komiteer');
                  setSortBy('relevant');
                  setDeadlineFilter('Alle frister');
                }}
                className="inline-flex min-h-11 items-center rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground hover:bg-muted"
              >
                Nullstill filtre
              </button>
            }
          />
        ) : (
          visibleItems.map((hearing) => {
            const display = getHearingDisplay(hearing);
            const title = getHoringTitle(hearing);
            const subtitle = getHoringSubtitle(hearing);
            const session = display.sessions[0];
            const sessionText = session?.tidspunkt ? formatStortingetDateTime(session.tidspunkt) : null;
            const sakCount = hearing.horing_sak_info_liste?.length ?? 0;

            return (
              <article key={`${hearing.id}:${title}`} data-dashboard-list-item>
                <SurfaceCard padded={false} className="p-4 sm:p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <HearingStatus display={display} />
                        {hearing.komite?.navn ? <span className="text-xs text-muted-foreground">{hearing.komite.navn}</span> : null}
                        {hearing.skriftlig != null ? <span className="text-xs text-muted-foreground">{hearing.skriftlig ? 'Skriftlig' : 'Muntlig'}</span> : null}
                      </div>
                      <h2 className="break-words text-base font-semibold leading-snug text-foreground sm:text-lg">{title}</h2>
                      {subtitle && subtitle !== title ? <p className="break-words text-sm text-muted-foreground">{subtitle}</p> : null}
                      <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
                        <HearingDeadline display={display} />
                        {!sessionText && display.startDate ? (
                          <span className="inline-flex items-start gap-2 text-sm text-muted-foreground"><Calendar className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{display.startDate}</span>
                        ) : null}
                        {sessionText ? (
                          <span className="inline-flex items-start gap-2 text-sm text-muted-foreground">
                            <Calendar className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                            <span>{sessionText}{session?.sted ? ` · ${session.sted}` : ''}</span>
                          </span>
                        ) : null}
                        {sakCount > 1 ? <span className="text-xs text-muted-foreground">{sakCount} saker</span> : null}
                      </div>
                    </div>
                    <Link
                      href={routes.horing(String(hearing.id))}
                      aria-label={`${display.officialSubmissionUrl ? 'Les og delta' : 'Se høring'}: ${title}`}
                      className="inline-flex min-h-11 shrink-0 items-center justify-between gap-2 self-start rounded-xl border border-border bg-background px-4 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:self-center"
                    >
                      {display.officialSubmissionUrl ? 'Les og delta' : 'Se høring'}
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
                    </Link>
                  </div>
                </SurfaceCard>
              </article>
            );
          })
        )}
      </div>

      <VisFlereListFooter
        visibleCount={shownCount}
        totalCount={totalCount}
        pageSize={pageSize}
        noun="høringer"
        loadMoreLabel="Vis flere"
        onLoadMore={loadMore}
      />
    </>
  );
}