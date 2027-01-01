'use client';

import Link from 'next/link';
import { Search, ArrowRight } from 'lucide-react';
import type { SakListItem } from '@/lib/stortinget';
import { getSakKindLabel } from '@/lib/stortinget-sak-presentation';
import { SAK_CATEGORY_BADGE_CLASS, SAK_KIND_BADGE_CLASS } from '@/lib/sak-status';
import { SakProcessingBadge } from '@/components/sak/sak-meta';
import { formatVotingDaysLeftLabel } from '@/lib/sak-voting-window';
import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { LayoutGroup } from 'motion/react';
import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { EmptyState } from '@/components/dashboard/empty-state';
import { dashboardSearchClass } from '@/components/dashboard/filter-field';
import { ChipGroup } from '@/components/ui/chip-group';
import { FilterTokenBar, type FilterToken } from '@/components/ui/filter-token-bar';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { MotionList, MotionListRow } from '@/components/motion/list-row';
import { SectionSettle } from '@/components/motion/section-settle';
import { TabUnderline } from '@/components/motion/tab-underline';
import { pollBallotSlugPhrase } from '@/lib/polls/ballot-buttons';
import { PageHeader } from '@/components/page-header';
import { ShareButton } from '@/components/share/share-button';
import { RssSubscribeButton } from '@/components/rss/rss-subscribe-button';
import { useAuth } from '@/hooks/use-auth';
import { useIsMounted } from '@/hooks/use-is-mounted';
import { routes } from '@/lib/routes';
import { PREFERENCE_KEYS } from '@/lib/preferences/keys';
import { usePersistedState } from '@/hooks/use-persisted-state';
import { STORTINGET_ACTIVE_SESSION_ID } from '@/lib/stortinget-config';

import { ISSUE_STANCE_LABELS, type IssueStance } from '@/lib/stances/types';
import { shouldFallbackUtforskToLexicalSearch } from '@/lib/search/utforsk-search-fallback';
import {
  UTFORSK_DEFAULT_SEARCH_SESSION_SORT,
  UTFORSK_DEFAULT_SORT,
  buildHybridRankMap,
  filterUtforskIssuesBySearch,
  type UtforskSearchIssue,
  isUtforskSearchQueryActive,
  isUtforskSortOption,
  resolveUtforskEffectiveSort,
  sortUtforskIssues,
  utforskSortOptionsForQuery,
  type UtforskSortOption,
} from '@/lib/search/utforsk-explore-display';

const ISSUE_PAGE_SIZE = 24;
const UTFORSK_HYBRID_SEARCH_DEBOUNCE_MS = 280;
const LABEL_CHIP_LIMIT = 12;

const UTFORSK_DEFAULT_STATUS = 'Alle statuser';
const UTFORSK_DEFAULT_SAK_KIND = 'Alle sakstyper';
/** One-time migration from pre-sort localStorage blob; removed on read. */
const LEGACY_UTFORSK_FILTERS_STORAGE_KEY = 'folkets:utforsk:filters';

/** Legacy blob in `folkets:utforsk:filters` — only `sortBy` is migrated. */
function readLegacyUtforskSort(): UtforskSortOption | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(LEGACY_UTFORSK_FILTERS_STORAGE_KEY);
    localStorage.removeItem(LEGACY_UTFORSK_FILTERS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { sortBy?: unknown };
    return isUtforskSortOption(parsed.sortBy) ? parsed.sortBy : null;
  } catch {
    localStorage.removeItem(LEGACY_UTFORSK_FILTERS_STORAGE_KEY);
    return null;
  }
}

function clearDeprecatedUtforskStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(LEGACY_UTFORSK_FILTERS_STORAGE_KEY);
    const sortRaw = localStorage.getItem(PREFERENCE_KEYS.utforsk.sort);
    if (sortRaw !== null) {
      const parsed = JSON.parse(sortRaw) as unknown;
      if (!isUtforskSortOption(parsed)) {
        localStorage.removeItem(PREFERENCE_KEYS.utforsk.sort);
      }
    }
  } catch {
    localStorage.removeItem(PREFERENCE_KEYS.utforsk.sort);
  }
}

export default function ExploreClient({
  initialIssues,
  issueLabels: initialLabels,
  popularLabels,
}: {
  initialIssues: SakListItem[];
  issueLabels: Record<string, string[]>;
  popularLabels: string[];
}) {
  const [issues] = useState(initialIssues);
  const { user } = useAuth();
  const isMounted = useIsMounted();
  const [userStances, setUserStances] = useState<Record<string, IssueStance>>({});
  const [stanceHistoryLoaded, setStanceHistoryLoaded] = useState(false);

  const [sortBy, setSortByPersisted] = usePersistedState(
    PREFERENCE_KEYS.utforsk.sort,
    UTFORSK_DEFAULT_SORT,
    isUtforskSortOption,
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [hybridResult, setHybridResult] = useState<{
    query: string;
    ids: string[] | null;
    issues: UtforskSearchIssue[];
  } | null>(null);
  const committedHybridIds = hybridResult?.ids ?? null;
  const committedHybridQuery = hybridResult?.query ?? null;
  const rankedIssues = hybridResult?.issues;
  const [hybridSearchPending, setHybridSearchPending] = useState(false);
  const hybridRequestGenRef = useRef(0);
  const hybridAbortRef = useRef<AbortController | null>(null);
  const [selectedStatus, setSelectedStatus] = useState(UTFORSK_DEFAULT_STATUS);
  const [selectedSakKind, setSelectedSakKind] = useState(UTFORSK_DEFAULT_SAK_KIND);
  const [selectedAiLabels, setSelectedAiLabels] = useState<string[]>([]);
  const [activeSearchSort, setActiveSearchSort] = useState<UtforskSortOption | null>(null);

  const displayedUserStances = user ? userStances : {};
  const activeAiLabels = selectedAiLabels;
  const firstOpenIssue = issues.find((issue) => issue.votingOpen && issue.status !== 'closed');

  const legacySortMigratedRef = useRef(false);

  const trimmedSearchQuery = searchQuery.trim();
  const hybridSearchEligible = isUtforskSearchQueryActive(trimmedSearchQuery);
  const searchFilterQuery = useMemo(
    () => (hybridSearchEligible ? trimmedSearchQuery : ''),
    [hybridSearchEligible, trimmedSearchQuery],
  );
  const resolvedActiveSearchSort = hybridSearchEligible
    ? (activeSearchSort ?? UTFORSK_DEFAULT_SEARCH_SESSION_SORT)
    : null;
  const effectiveSortBy = useMemo(
    () => resolveUtforskEffectiveSort(hybridSearchEligible, resolvedActiveSearchSort, sortBy),
    [hybridSearchEligible, resolvedActiveSearchSort, sortBy],
  );
  const sortOptions = utforskSortOptionsForQuery(hybridSearchEligible);

  const showHybridSearchIndicator =
    hybridSearchEligible && committedHybridQuery !== trimmedSearchQuery;

  useEffect(() => {
    if (!hybridSearchEligible) {
      hybridAbortRef.current?.abort();
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      const queryForRequest = trimmedSearchQuery;
      const requestGen = hybridRequestGenRef.current + 1;
      hybridRequestGenRef.current = requestGen;
      hybridAbortRef.current?.abort();
      const controller = new AbortController();
      hybridAbortRef.current = controller;
      setHybridSearchPending(true);

      const url = `/api/dashboard/utforsk/issue-search?q=${encodeURIComponent(queryForRequest)}`;
      fetch(url, { credentials: 'same-origin', signal: controller.signal })
        .then((res) => (res.ok || res.status === 429 ? res.json() : null))
        .then((payload: { issueIds?: string[] | null; issues?: UtforskSearchIssue[] } | null) => {
          if (cancelled || requestGen !== hybridRequestGenRef.current) return;
          setHybridResult({
            query: queryForRequest,
            ids: Array.isArray(payload?.issueIds) ? payload.issueIds.map(String) : null,
            issues: Array.isArray(payload?.issues) ? payload.issues : [],
          });
        })
        .catch((error: unknown) => {
          if (cancelled || requestGen !== hybridRequestGenRef.current) return;
          if (error instanceof DOMException && error.name === 'AbortError') return;
          setHybridResult({ query: queryForRequest, ids: null, issues: [] });
        })
        .finally(() => {
          if (cancelled || requestGen !== hybridRequestGenRef.current) return;
          setHybridSearchPending(false);
        });
    }, UTFORSK_HYBRID_SEARCH_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      hybridAbortRef.current?.abort();
      window.clearTimeout(timer);
    };
  }, [trimmedSearchQuery, hybridSearchEligible]);

  const resetUtforskFilters = useCallback(() => {
    setSearchQuery('');
    hybridAbortRef.current?.abort();
    setHybridResult(null);
    setHybridSearchPending(false);
    setActiveSearchSort(null);
    setSelectedStatus(UTFORSK_DEFAULT_STATUS);
    setSelectedSakKind(UTFORSK_DEFAULT_SAK_KIND);
    setSelectedAiLabels([]);
    setSortByPersisted(UTFORSK_DEFAULT_SORT);
  }, [setSortByPersisted]);

  const hasActiveUtforskFilters =
    hybridSearchEligible ||
    selectedStatus !== UTFORSK_DEFAULT_STATUS ||
    selectedSakKind !== UTFORSK_DEFAULT_SAK_KIND ||
    activeAiLabels.length > 0 ||
    sortBy !== UTFORSK_DEFAULT_SORT;

  useEffect(() => {
    if (!isMounted || legacySortMigratedRef.current) return;
    legacySortMigratedRef.current = true;
    clearDeprecatedUtforskStorage();
    const legacySort = readLegacyUtforskSort();
    if (legacySort) setSortByPersisted(legacySort);
  }, [isMounted, setSortByPersisted]);

  const setSelectedStatusFilter = (status: string) => {
    setSelectedStatus(status);
  };
  const setSelectedSakKindFilter = (sakKind: string) => {
    setSelectedSakKind(sakKind);
  };
  const setSortBy = (next: string) => {
    if (!isUtforskSortOption(next)) return;
    if (hybridSearchEligible) {
      setActiveSearchSort(next);
      return;
    }
    setSortByPersisted(next);
  };

  const toggleAiLabel = (label: string) => {
    setSelectedAiLabels((current) =>
      current.includes(label) ? current.filter((l) => l !== label) : [...current, label],
    );
  };

  const issueLabels = useMemo(() => {
    if (committedHybridQuery !== searchFilterQuery || !rankedIssues?.length) return initialLabels;
    return { ...initialLabels, ...Object.fromEntries(rankedIssues.map((row) => [row.id, row.labels])) };
  }, [initialLabels, committedHybridQuery, searchFilterQuery, rankedIssues]);

  // Compute displayed issues based on current filters
  const computeDisplayedIssues = useCallback(() => {
    let result = filterUtforskIssuesBySearch(issues, {
      rankedIssues,
      trimmedQuery: searchFilterQuery,
      hybridIssueIds: committedHybridIds,
      hybridCommittedQuery: committedHybridQuery,
    });
    if (selectedStatus === 'Under behandling') {
      result = result.filter((issue) => issue.status !== 'closed');
    } else if (selectedStatus === 'Ferdigbehandlet / Historikk') {
      result = result.filter((issue) => issue.status === 'closed');
    }
    if (selectedSakKind === 'Lovforslag') {
      result = result.filter((issue) => issue.sakKind === 'lovforslag');
    } else if (selectedSakKind === 'Representantforslag') {
      result = result.filter((issue) => issue.sakKind === 'representantforslag');
    } else if (selectedSakKind === 'Andre') {
      result = result.filter(
        (issue) => issue.sakKind !== 'lovforslag' && issue.sakKind !== 'representantforslag',
      );
    }
    if (activeAiLabels.length > 0) {
      result = result.filter((issue) => {
        const labels = issueLabels[String(issue.id)] ?? [];
        return activeAiLabels.some((label) => labels.includes(label));
      });
    }

    const hybridRank =
      committedHybridQuery === searchFilterQuery &&
      !shouldFallbackUtforskToLexicalSearch(committedHybridIds)
        ? buildHybridRankMap(committedHybridIds)
        : null;

    return sortUtforskIssues(result, effectiveSortBy, hybridRank);
  }, [
    issues,
    rankedIssues,
    selectedStatus,
    selectedSakKind,
    searchFilterQuery,
    committedHybridIds,
    committedHybridQuery,
    activeAiLabels,
    effectiveSortBy,
    issueLabels,
  ]);

  const displayedIssues = computeDisplayedIssues();

  // Reset "show more" pagination whenever the filter/sort combination changes,
  // deriving it during render rather than via a setState-in-effect.
  const [visibleCount, setVisibleCount] = useState(ISSUE_PAGE_SIZE);
  const filterKey = useMemo(
    () =>
      JSON.stringify([
        trimmedSearchQuery,
        committedHybridIds,
        committedHybridQuery,
        hybridSearchPending,
        effectiveSortBy,
        selectedStatus,
        selectedSakKind,
        sortBy,
        activeAiLabels,
      ]),
    [
      trimmedSearchQuery,
      committedHybridIds,
      committedHybridQuery,
      hybridSearchPending,
      effectiveSortBy,
      selectedStatus,
      selectedSakKind,
      sortBy,
      activeAiLabels,
    ],
  );
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (prevFilterKey !== filterKey) {
    setPrevFilterKey(filterKey);
    setVisibleCount(ISSUE_PAGE_SIZE);
  }
  const visibleIssues = displayedIssues.slice(0, visibleCount);
  const hasMoreIssues = displayedIssues.length > visibleIssues.length;
  const listScopeFiltered = displayedIssues.length !== issues.length;

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetch('/api/user/stance-history')
      .then((res) => res.json())
      .then((data) => {
        if (cancelled || !Array.isArray(data)) return;
        const map: Record<string, IssueStance> = {};
        for (const row of data) {
          const id = row.stortinget_issue_id ?? row.issue_id ?? row.id;
          const stance = row.stance;
          if (id && stance && ['enig', 'uenig', 'ikke_interessert'].includes(stance)) {
            map[String(id)] = stance as IssueStance;
          }
        }
        setUserStances(map);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setStanceHistoryLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const filterTokens: FilterToken[] = [
    {
      id: 'status',
      label: 'Status',
      value: selectedStatus,
      options: [
        { value: 'Alle statuser', label: 'Alle statuser' },
        { value: 'Under behandling', label: 'Under behandling' },
        { value: 'Ferdigbehandlet / Historikk', label: 'Historikk (Ferdigbehandlet)' },
      ],
      onChange: setSelectedStatusFilter,
    },
    {
      id: 'sakkind',
      label: 'Sakstype',
      value: selectedSakKind,
      options: [
        { value: 'Alle sakstyper', label: 'Alle sakstyper' },
        { value: 'Lovforslag', label: 'Lovforslag' },
        { value: 'Representantforslag', label: 'Representantforslag' },
        { value: 'Andre', label: 'Andre' },
      ],
      onChange: setSelectedSakKindFilter,
    },
  ];

  return (
    <DashboardPage className="space-y-5">
      <SectionSettle>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <PageHeader
            title="Saker"
            description="Lovforslag og representantforslag fra Stortinget."
            tourMobileId="saker"
          />
          <div className="mt-1 flex shrink-0 flex-wrap items-center justify-end gap-2">
            <RssSubscribeButton defaultFeed="saker" label="RSS" className="px-3" />
            <ShareButton
              ariaLabel="Del Saker"
              dialogTitle="Del Saker"
              url={routes.saker}
              title="Saker på Folkets Meninger"
              text="Se Stortingssaker og holdninger på Folkets Meninger"
              description="Lovforslag og representantforslag fra Stortinget — les, stem og følg med."
            />
          </div>
        </div>
      </SectionSettle>

      {user &&
      stanceHistoryLoaded &&
      Object.keys(displayedUserStances).length === 0 ? (
        <div className="rounded-2xl border border-brand/20 bg-brand/5 px-5 py-4">
          <h2 className="text-md font-bold text-foreground">
            Del din holdning
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Marker om du er enig, uenig eller ikke interessert i saker fra Stortinget.
            Holdningene dine brukes til Valgomat og hjertesaker.
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            Nasjonale {pollBallotSlugPhrase()}-avstemninger lages når en mening får nok popularitet — se Avstemninger.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {firstOpenIssue ? (
              <Link
                href={routes.sak(String(firstOpenIssue.id))}
                className="inline-flex min-h-11 items-center rounded-lg bg-brand px-3 py-2 text-sm font-medium text-brand-foreground hover:bg-brand/90"
              >
                Åpne en sak
              </Link>
            ) : issues[0] ? (
              <Link
                href={routes.sak(String(issues[0].id))}
                className="inline-flex min-h-11 items-center rounded-lg bg-brand px-3 py-2 text-sm font-medium text-brand-foreground hover:bg-brand/90"
              >
                Åpne en sak
              </Link>
            ) : null}
            <Link
              href={routes.avstemninger}
              className="inline-flex min-h-11 items-center rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground hover:bg-muted"
            >
              Gå til avstemninger
            </Link>
          </div>
        </div>
      ) : null}

      <SectionSettle>
        <SurfaceCard className="space-y-4 p-4 sm:p-5" padded={false}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <Search className="h-5 w-5 text-muted-foreground" />
              </div>
              <input
                type="search"
                aria-label="Søk i saker"
                value={searchQuery}
                onChange={(e) => {
                  if (e.target.value.trim() !== trimmedSearchQuery) setHybridResult(null);
                  setSearchQuery(e.target.value);
                }}
                className={dashboardSearchClass()}
                placeholder="Søk i saker"
                autoComplete="off"
                aria-busy={showHybridSearchIndicator}
              />
            </div>
            {hasActiveUtforskFilters ? (
              <button
                type="button"
                onClick={resetUtforskFilters}
                className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/50 px-4 text-sm font-semibold text-foreground hover:bg-muted"
              >
                Nullstill
              </button>
            ) : null}
          </div>
          <FilterTokenBar tokens={filterTokens} aria-label="Filtrer saker" />
          {popularLabels.length > 0 ? (
            <div className="space-y-2 border-t border-border pt-3">
              <p className="text-sm font-medium text-foreground">Emne</p>
              <ChipGroup
                ariaLabel="Filtrer på emne"
                options={popularLabels.map(label => ({ value: label, label }))}
                maxVisible={LABEL_CHIP_LIMIT}
                selected={activeAiLabels}
                onToggle={toggleAiLabel}
                onClear={() => setSelectedAiLabels([])}
              />
            </div>
          ) : null}
          <div className="space-y-2 border-t border-border pt-3">
            <p className="text-sm font-medium text-foreground">Sorter etter</p>
            <LayoutGroup>
            <div role="group" aria-label="Sorter saker" className="flex flex-wrap gap-2">
              {sortOptions.map((option) => {
                const selected = effectiveSortBy === option;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSortBy(option)}
                    className={`relative min-h-11 rounded-full px-4 py-2 text-sm font-semibold border transition-colors motion-safe:active:scale-[0.98] ${
                      selected
                        ? 'bg-foreground text-background border-foreground'
                        : 'bg-card text-foreground border-border hover:border-muted-foreground/40'
                    }`}
                  >
                    {option === 'Nyeste først' ? 'Nyeste' : option}
                    {selected ? <TabUnderline layoutId="utforsk-sort" /> : null}
                  </button>
                );
              })}
            </div>
            </LayoutGroup>
          </div>
        </SurfaceCard>
      </SectionSettle>

      <SectionSettle>
        <div className="space-y-3" aria-busy={showHybridSearchIndicator}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className="text-base font-semibold text-foreground">
              {hybridSearchEligible ? 'Søketreff' : 'Stortingssaker'}
              <span className="ml-2 font-normal text-muted-foreground">{displayedIssues.length}</span>
            </h2>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {showHybridSearchIndicator
                ? 'Søker …'
                : hybridSearchEligible
                  ? `Viser ${visibleIssues.length} av ${displayedIssues.length} treff`
                  : listScopeFiltered
                    ? `${displayedIssues.length} av ${issues.length} saker · sesjon ${STORTINGET_ACTIVE_SESSION_ID}`
                    : `Sesjon ${STORTINGET_ACTIVE_SESSION_ID}`}
            </p>
          </div>
          {showHybridSearchIndicator && displayedIssues.length === 0 ? (
            <div className="space-y-3" aria-hidden="true">
              {[0, 1, 2].map(i => (
                <div key={i} className="h-32 rounded-2xl border border-border bg-muted/40 motion-safe:animate-pulse" />
              ))}
            </div>
          ) : displayedIssues.length === 0 ? (
            <EmptyState
              title={
                issues.length === 0
                  ? 'Ingen saker tilgjengelig akkurat nå'
                  : effectiveSortBy === 'Snart votering'
                  ? 'Ingen saker med kjent votering'
                  : hybridSearchEligible
                    ? 'Ingen saker matcher søket ditt'
                    : 'Ingen saker matcher filtrene'
              }
              description={
                issues.length === 0
                  ? 'Listen fra Stortinget er tom akkurat nå. Prøv igjen om litt.'
                  : effectiveSortBy === 'Snart votering'
                  ? 'Stortinget har ikke publisert en framtidig votering for sakene som matcher filtrene dine ennå.'
                  : hybridSearchEligible
                    ? 'Prøv et annet søk, eller nullstill filtrene for å se alle saker.'
                    : 'Prøv å endre søk, status eller emne for å se flere saker.'
              }
              action={
                <button
                  type="button"
                  onClick={resetUtforskFilters}
                  className="inline-flex min-h-11 items-center rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground hover:bg-muted"
                >
                  Nullstill
                </button>
              }
            />
          ) : (
            <MotionList className="space-y-3">
            {visibleIssues.map((issue, issueIndex) => {
              const sakKindLabel = issue.sakKind
                ? getSakKindLabel(issue.sakKind)
                : null;
              return (
                <MotionListRow id={String(issue.id)} key={issue.id}>
                  <div {...(issueIndex === 0 ? { 'data-tour': 'sak-innhold' } : {})}>
                    <SurfaceCard padded={false} className="motion-safe:transition-shadow hover:shadow-md">
                      <Link
                        href={routes.sak(String(issue.id))}
                        className="group block min-w-0 space-y-3 rounded-2xl p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          {issue.sakKind ? (
                            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${SAK_KIND_BADGE_CLASS}`}>
                              {sakKindLabel}
                            </span>
                          ) : null}
                          {issue.category && (!issue.sakKind || issue.category !== sakKindLabel) ? (
                            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${SAK_CATEGORY_BADGE_CLASS}`}>
                              {issue.category}
                            </span>
                          ) : null}
                          <SakProcessingBadge status={issue.status} size="sm" />
                        </div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1">
                            <h3 className="break-words text-lg font-semibold leading-snug text-foreground motion-safe:transition-colors group-hover:text-brand">{issue.title}</h3>
                            {issue.henvisning ? <p className="break-words text-xs text-muted-foreground">{issue.henvisning}</p> : null}
                            {issue.summary ? <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{issue.summary}</p> : null}
                          </div>
                          <ArrowRight className="mt-1 h-5 w-5 shrink-0 text-brand motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden="true" />
                        </div>
                        {(issueLabels[String(issue.id)] ?? []).length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {(issueLabels[String(issue.id)] ?? []).slice(0, 3).map(label => (
                              <span key={`${issue.id}-${label}`} className="rounded-full bg-brand/10 px-2 py-0.5 text-xs font-medium text-brand">{label}</span>
                            ))}
                          </div>
                        ) : null}
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-border/70 pt-2 text-xs">
                          <div className="text-muted-foreground">
                            {issue.votingOpen && issue.votingDaysLeft ? (
                              <span className="font-medium text-emerald-700 dark:text-emerald-300">{formatVotingDaysLeftLabel(issue.votingDaysLeft)}</span>
                            ) : issue.date ? <span>Sist oppdatert: {issue.date}</span> : null}
                          </div>
                          {displayedUserStances[String(issue.id)] ? (
                            <span className="font-medium text-foreground">Din holdning: {ISSUE_STANCE_LABELS[displayedUserStances[String(issue.id)]]}</span>
                          ) : (
                            <span className="font-medium text-brand">Les saken og marker holdning</span>
                          )}
                        </div>
                      </Link>
                    </SurfaceCard>
                  </div>
                </MotionListRow>
              );
            })}
            </MotionList>
          )}
          {hasMoreIssues ? (
            <div className="flex flex-col items-center gap-2 border-t border-border pt-6">
              <p className="text-sm text-muted-foreground">
                Viser {visibleIssues.length} av {displayedIssues.length} saker
              </p>
              <button
                type="button"
                onClick={() => setVisibleCount((count) => count + ISSUE_PAGE_SIZE)}
                className="inline-flex min-h-11 items-center rounded-lg border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground shadow-sm hover:bg-muted"
              >
                Vis flere saker ({Math.min(ISSUE_PAGE_SIZE, displayedIssues.length - visibleIssues.length)} til)
              </button>
            </div>
          ) : displayedIssues.length > ISSUE_PAGE_SIZE ? (
            <p className="border-t border-border pt-4 text-center text-sm text-muted-foreground">
              Alle {displayedIssues.length} saker er lastet inn.
            </p>
          ) : null}
        </div>
      </SectionSettle>
    </DashboardPage>
  );
}
