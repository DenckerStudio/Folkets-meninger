'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, Landmark, MapPin, Search, Users } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/empty-state';
import { dashboardSearchClass } from '@/components/dashboard/filter-field';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { VisFlereListFooter } from '@/components/dashboard/vis-flere-list-footer';
import { useDashboardListPagination } from '@/hooks/use-dashboard-list-pagination';
import { TeamProfileGrid, TeamProfileGridItem } from '@/components/ui/team-profile-grid';
import { PartyMark } from '@/components/motion/party-mark';
import { SectionSettle } from '@/components/motion/section-settle';
import { PartyLogo } from '@/components/politikere/party-logo';
import { getPersonbildeUrl } from '@/lib/stortinget-utils';
import type { PolitikerOversikt } from '@/lib/stortinget';
import { routes } from '@/lib/routes';
import { PREFERENCE_KEYS } from '@/lib/preferences/keys';
import { getPartyLogoSrc, uniquePartyNames } from '@/lib/party-logos';
import { cn } from '@/lib/utils';

function PolitikerCard({ rep }: { rep: PolitikerOversikt }) {
  const fullName = `${rep.fornavn} ${rep.etternavn}`.trim();
  const roleLabel = rep.erRegjeringsmedlem ? rep.tittel || 'Statsråd' : rep.tittel || 'Stortingsrepresentant';
  const locationLabel = rep.departement || rep.fylke.navn;
  const sakerCount = rep.saker_count ?? 0;
  const sporsmalCount = rep.sporsmal_count ?? 0;
  const votesCount = rep.votes_count ?? 0;

  return (
    <SectionSettle className="h-full w-full min-w-0">
      <Link
        href={routes.politiker(String(rep.id))}
        className="group block h-full min-h-11 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
        aria-label={`Åpne profilen til ${fullName}`}
      >
        <SurfaceCard
          className="relative flex h-full w-full min-w-0 flex-col gap-3 p-4 pr-10 transition-shadow hover:border-brand/30 hover:shadow-md sm:flex-row sm:items-stretch sm:gap-4 lg:pr-12"
          padded={false}
        >
          <ArrowRight
            className="pointer-events-none absolute top-4 right-4 hidden h-4 w-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 lg:block"
            aria-hidden
          />
          <div className="relative mx-auto h-20 w-16 shrink-0 overflow-hidden rounded-xl border border-border bg-muted/40 sm:mx-0 sm:h-24 sm:w-[4.5rem]">
            <Image
              src={getPersonbildeUrl(rep.id, 'lite', true)}
              alt=""
              fill
              className="object-cover object-top"
              sizes="72px"
            />
          </div>

          <div className="flex min-w-0 flex-1 flex-col">
            <h3 className="text-lg font-semibold leading-snug text-foreground transition-colors group-hover:text-brand">
              {fullName}
            </h3>
            <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{roleLabel}</p>

            <div className="mt-2 flex min-w-0 items-center gap-1.5 text-xs font-medium text-foreground">
              {typeof getPartyLogoSrc(rep.parti.navn) === 'string' ? (
                <PartyMark label={rep.parti.navn} className="h-5 w-5 shrink-0">
                  <PartyLogo partyName={rep.parti.navn} decorative className="h-5 w-5" />
                </PartyMark>
              ) : null}
              <span className="min-w-0 break-words">
                {rep.parti.navn}
              </span>
            </div>

            <p className="mt-2 flex min-w-0 items-start gap-1.5 text-sm text-muted-foreground">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              <span className="line-clamp-2 break-words lg:line-clamp-1 lg:group-hover:line-clamp-none">
                {locationLabel}
              </span>
            </p>

            <ul className="mt-auto flex flex-wrap gap-2 pt-3 text-xs text-muted-foreground">
              {sporsmalCount > 0 ? (
                <li className="rounded-full border border-border bg-muted/40 px-2.5 py-1">
                  {sporsmalCount} spørsmål
                </li>
              ) : null}
              {sakerCount > 0 ? (
                <li className="rounded-full border border-border bg-muted/40 px-2.5 py-1">{sakerCount} saker</li>
              ) : null}
              {votesCount > 0 ? (
                <li className="rounded-full border border-border bg-muted/40 px-2.5 py-1">
                  {votesCount} avstemninger
                </li>
              ) : null}
              {rep.erRegjeringsmedlem ? (
                <li className="hidden rounded-full border border-border bg-muted/40 px-2.5 py-1 lg:group-hover:inline-flex">
                  I regjering
                </li>
              ) : null}
            </ul>
          </div>
        </SurfaceCard>
      </Link>
    </SectionSettle>
  );
}

type PolitikereExplorerProps = {
  politikere: PolitikerOversikt[];
};

function matchesSearch(rep: PolitikerOversikt, query: string): boolean {
  return (
    rep.fornavn.toLowerCase().includes(query) ||
    rep.etternavn.toLowerCase().includes(query) ||
    rep.parti.navn.toLowerCase().includes(query) ||
    rep.fylke.navn.toLowerCase().includes(query) ||
    (rep.tittel?.toLowerCase().includes(query) ?? false) ||
    (rep.departement?.toLowerCase().includes(query) ?? false)
  );
}

export default function PolitikereExplorer({ politikere }: PolitikereExplorerProps) {
  const searchParams = useSearchParams();
  const selectedParty = searchParams.get('parti');
  const listRef = useRef<HTMLDivElement>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    try {
      localStorage.removeItem(PREFERENCE_KEYS.politikere.search);
    } catch {
      // ignore
    }
  }, []);

  const partyNames = useMemo(
    () => uniquePartyNames(politikere.map((rep) => rep.parti.navn)),
    [politikere],
  );

  useEffect(() => {
    if (!selectedParty) return;
    const chip = document.getElementById(`party-chip-${selectedParty}`);
    chip?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' });
  }, [selectedParty, reducedMotion]);

  const filteredPolitikere = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const base = politikere.filter((rep) => {
      if (selectedParty && rep.parti.navn !== selectedParty) return false;
      if (query && !matchesSearch(rep, query)) return false;
      return true;
    });

    return [...base].sort((a, b) => a.etternavn.localeCompare(b.etternavn, 'no'));
  }, [politikere, searchQuery, selectedParty]);

  const regjeringsmedlemmer = useMemo(
    () =>
      filteredPolitikere
        .filter((p) => p.erRegjeringsmedlem)
        .sort((a, b) => (a.regjeringsSortering ?? 999) - (b.regjeringsSortering ?? 999)),
    [filteredPolitikere],
  );

  const showRegjeringSection = !searchQuery.trim() && !selectedParty && regjeringsmedlemmer.length > 0;

  const listedPolitikere = useMemo(() => {
    if (!showRegjeringSection) return filteredPolitikere;
    const regjeringsIds = new Set(regjeringsmedlemmer.map((p) => p.id));
    return filteredPolitikere.filter((p) => !regjeringsIds.has(p.id));
  }, [filteredPolitikere, regjeringsmedlemmer, showRegjeringSection]);

  const filterKey = `${searchQuery.trim().toLowerCase()}|${selectedParty ?? ''}`;

  const {
    listContainerRef,
    visibleItems: visibleListedPolitikere,
    loadMore,
    pageSize,
    totalCount: listedTotalCount,
  } = useDashboardListPagination(listedPolitikere, { filterKey });

  // Missing presentation assets must never hide the official source records.
  // An empty source list is also different from a valid list with no matches.
  if (politikere.length === 0) {
    return (
      <EmptyState
        title="Ingen politikere tilgjengelig"
        description="Oversikten inneholder ingen politikere akkurat nå. Prøv igjen om litt."
      />
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <SectionSettle>
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">Velg et parti for å filtrere politikere.</p>
          <div className="flex flex-wrap gap-2">
            {partyNames.map((name) => {
              const active = selectedParty === name;
              return (
                <Link
                  key={name}
                  id={`party-chip-${name}`}
                  href={active ? routes.politikere : routes.parti(name)}
                  className={cn(
                    'inline-flex min-h-11 max-w-full items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium',
                    active
                      ? 'border-brand bg-brand/10 text-brand'
                      : 'border-border bg-card text-foreground hover:border-brand/40',
                  )}
                  aria-current={active ? 'page' : undefined}
                >
                  {typeof getPartyLogoSrc(name) === 'string' ? (
                    <PartyMark label={name} className="h-8 w-8 shrink-0 overflow-visible">
                      <PartyLogo partyName={name} decorative className="h-8 w-8" />
                    </PartyMark>
                  ) : null}
                  <span className="min-w-0 break-words">{name}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </SectionSettle>

      <SectionSettle>
        <SurfaceCard className="flex flex-col items-stretch justify-between gap-3 p-4 sm:flex-row sm:items-center" padded={false}>
          <div className="relative w-full sm:w-96">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
              <Search className="h-4 w-4 text-muted-foreground" aria-hidden />
            </div>
            <input
              type="search"
              aria-label="Søk i politikere"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={dashboardSearchClass()}
              placeholder="Søk i politikere"
            />
          </div>
          <div className="flex min-h-11 items-center rounded-xl border border-border bg-muted/40 px-4 py-2 text-sm text-muted-foreground">
            <Users className="mr-2 h-4 w-4 text-muted-foreground" aria-hidden />
            <span aria-live="polite">
              {filteredPolitikere.length} {filteredPolitikere.length === 1 ? 'politiker' : 'politikere'}
              {searchQuery.trim() || selectedParty ? ` (av ${politikere.length} totalt)` : ''}
            </span>
          </div>
        </SurfaceCard>
      </SectionSettle>

      {showRegjeringSection ? (
        <SectionSettle>
          <section className="space-y-4">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-bold text-foreground">
                <Landmark className="h-5 w-5 text-brand" />
                Regjeringen
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Statsminister, statsråder og regjeringsmedlemmer fra Stortingets åpne data.
              </p>
            </div>
            <TeamProfileGrid>
              {regjeringsmedlemmer.map((rep) => (
                <TeamProfileGridItem key={rep.id}>
                  <PolitikerCard rep={rep} />
                </TeamProfileGridItem>
              ))}
            </TeamProfileGrid>
          </section>
        </SectionSettle>
      ) : null}

      <SectionSettle>
        <div ref={listRef} className="scroll-mt-24 space-y-6" style={{ overflowAnchor: 'none' }}>
          {listedPolitikere.length === 0 && !showRegjeringSection ? (
            <EmptyState
              title="Ingen politikere matcher søket"
              description={
                selectedParty
                  ? `Ingen politikere funnet for ${selectedParty}${searchQuery.trim() ? ` som matcher «${searchQuery}»` : ''}.`
                  : `Ingen politikere funnet som matcher «${searchQuery}».`
              }
              action={selectedParty ? (
                <Link href={routes.politikere} onClick={() => setSearchQuery('')} className="inline-flex min-h-11 items-center rounded-xl border border-border bg-card px-4 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Nullstill filtre</Link>
              ) : (
                <button type="button" onClick={() => setSearchQuery('')} className="inline-flex min-h-11 items-center rounded-xl border border-border bg-card px-4 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Nullstill søk</button>
              )}
            />
          ) : listedPolitikere.length > 0 ? (
            <>
              <div ref={listContainerRef}>
                <TeamProfileGrid>
                  {visibleListedPolitikere.map((rep) => (
                    <TeamProfileGridItem key={rep.id} data-dashboard-list-item>
                      <PolitikerCard rep={rep} />
                    </TeamProfileGridItem>
                  ))}
                </TeamProfileGrid>
              </div>
              <VisFlereListFooter
                visibleCount={visibleListedPolitikere.length}
                totalCount={listedTotalCount}
                pageSize={pageSize}
                noun={listedTotalCount === 1 ? 'politiker' : 'politikere'}
                loadMoreLabel="Vis flere"
                onLoadMore={loadMore}
              />
            </>
          ) : null}
        </div>
      </SectionSettle>
    </div>
  );
}
