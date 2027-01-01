'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ChevronDown, Search, X } from 'lucide-react';
import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { EmptyState } from '@/components/dashboard/empty-state';
import { dashboardControlClass, dashboardSearchClass } from '@/components/dashboard/filter-field';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import FadeIn from '@/components/fade-in';
import { ComposerBanner } from '@/components/opinions/composer-banner';
import { OpinionCard } from '@/components/opinions/opinion-card';
import { PageHeader } from '@/components/page-header';
import { ShareTrigger } from '@/components/share/share-trigger';
import { routes } from '@/lib/routes';
import {
  countUserOpinionsByTopic,
  sortOpinionsWithSystemTapering,
  type OpinionListSortMode,
} from '@/lib/opinions/list-sort';
import type { OpinionListItem, SakPickerOption } from '@/lib/opinions/types';

type FolketsMeningerClientProps = {
  opinions: OpinionListItem[];
  sakOptions: SakPickerOption[];
  issueId?: string | null;
  initialCompose?: boolean;
  loadFailed?: boolean;
};

export function FolketsMeningerClient({
  opinions,
  sakOptions,
  issueId = null,
  initialCompose = false,
  loadFailed = false,
}: FolketsMeningerClientProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [stanceFilter, setStanceFilter] = useState('Alle');
  const [sortBy, setSortBy] = useState('Nyeste først');

  const scopedTitle = useMemo(() => {
    if (!issueId) return null;
    return sakOptions.find((option) => option.id === issueId)?.title ?? null;
  }, [issueId, sakOptions]);

  const userCountsByTopic = useMemo(() => countUserOpinionsByTopic(opinions), [opinions]);

  const displayed = useMemo(() => {
    let next = opinions;
    if (stanceFilter === 'For') next = next.filter((item) => item.stance === 'for');
    if (stanceFilter === 'Blank') next = next.filter((item) => item.stance === 'blank');
    if (stanceFilter === 'Imot') next = next.filter((item) => item.stance === 'imot');

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      next = next.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.body.toLowerCase().includes(q) ||
          (item.issueTitle ?? '').toLowerCase().includes(q),
      );
    }

    const sortMode: OpinionListSortMode = sortBy === 'Mest engasjement' ? 'engagement' : 'newest';
    return sortOpinionsWithSystemTapering(next, sortMode, userCountsByTopic);
  }, [opinions, searchQuery, sortBy, stanceFilter, userCountsByTopic]);

  const filtersActive = Boolean(searchQuery.trim() || stanceFilter !== 'Alle' || sortBy !== 'Nyeste først');
  function resetFilters() {
    setSearchQuery('');
    setStanceFilter('Alle');
    setSortBy('Nyeste først');
  }

  return (
    <DashboardPage className="space-y-5">
      <FadeIn delay={0.1}>
        <div className="flex items-start justify-between gap-3">
          <PageHeader
            title="Folkets meninger"
            description="Les innbyggernes standpunkter, utforsk kildebaserte debattinnlegg og del din egen mening."
          />
          <ShareTrigger
            ariaLabel="Del Folkets meninger"
            dialogTitle={scopedTitle ? 'Del meningene om saken' : 'Del Folkets meninger'}
            url={issueId ? routes.folketsMeningerForSak(issueId) : routes.folketsMeninger}
            title={scopedTitle ? `Folkets meninger om ${scopedTitle}` : 'Folkets meninger'}
            text={
              scopedTitle
                ? `Se hva folk mener om «${scopedTitle}» på Folkets Meninger`
                : 'Se hva folk mener om sakene på Stortinget'
            }
            description="Les og del meninger om Stortingssaker. Ett innlegg per bruker, med for- og imot-punkter."
            className="mt-1"
          />
        </div>
      </FadeIn>

      <FadeIn delay={0.12} direction="up">
        <div data-tour="meninger">
        <ComposerBanner
          sakOptions={sakOptions}
          initialIssueId={issueId}
          initialExpanded={initialCompose}
        />
        </div>
      </FadeIn>

      {issueId ? (
        <FadeIn delay={0.15} direction="up">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-brand/25 bg-brand-soft/40 px-4 py-3">
            <span className="text-sm text-foreground">
              Viser meninger om{' '}
              <strong className="font-semibold">{scopedTitle ?? `Sak ${issueId}`}</strong>
            </span>
            <div className="flex flex-wrap gap-x-4 sm:ml-auto">
              <Link
                href={routes.sak(issueId)}
                className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand hover:underline"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Tilbake til saken
              </Link>
              <Link
                href={routes.folketsMeninger}
                className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand hover:underline"
              >
                Vis alle meninger
                <X className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </FadeIn>
      ) : null}

      {!loadFailed ? (
        <FadeIn delay={0.15} direction="up">
          <SurfaceCard padded={false} className="space-y-3 p-4 sm:p-5">
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <Search className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
              </div>
              <input
                type="search"
                aria-label="Søk i folkets meninger"
                value={searchQuery}
                onChange={event => setSearchQuery(event.target.value)}
                placeholder="Søk i folkets meninger"
                className={dashboardSearchClass()}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="min-w-0 space-y-1.5 text-sm font-medium text-foreground">
                <span>Standpunkt</span>
                <span className="relative block">
                  <select value={stanceFilter} onChange={event => setStanceFilter(event.target.value)} className={dashboardControlClass()}>
                    <option value="Alle">Alle standpunkt</option>
                    <option value="For">For</option>
                    <option value="Blank">Blank</option>
                    <option value="Imot">Imot</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                </span>
              </label>
              <label className="min-w-0 space-y-1.5 text-sm font-medium text-foreground">
                <span>Sorter etter</span>
                <span className="relative block">
                  <select value={sortBy} onChange={event => setSortBy(event.target.value)} className={dashboardControlClass()}>
                    <option value="Nyeste først">Nyeste først</option>
                    <option value="Mest engasjement">Mest engasjement</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                </span>
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <p className="max-w-prose">Viser de siste innhentede innleggene. Kildebaserte systeminnlegg kan prioriteres på temaer med få brukerinnlegg.{sortBy === 'Mest engasjement' ? ' Rangeringen teller selve innlegget og svarene.' : ''}</p>
              {filtersActive ? <button type="button" onClick={resetFilters} className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm font-semibold text-foreground hover:bg-muted">Nullstill</button> : null}
            </div>
          </SurfaceCard>
        </FadeIn>
      ) : null}

      <FadeIn delay={0.22} direction="up">
        <div className="space-y-3">
          {loadFailed ? (
            <EmptyState compact tone="error" title="Kunne ikke hente meningene" description="Prøv igjen om litt. Du kan fortsatt utforske saker." action={<Link href={routes.saker} className="inline-flex min-h-11 items-center rounded-lg border border-border bg-card px-4 text-sm font-semibold hover:bg-muted">Se saker</Link>} />
          ) : (
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-foreground">Innlegg <span className="ml-1 font-normal text-muted-foreground">{displayed.length}</span></h2>
              <p className="text-sm text-muted-foreground" aria-live="polite">Viser {displayed.length} av {opinions.length} innhentede innlegg</p>
            </div>
          )}
          {!loadFailed && (displayed.length === 0 ? (
            <EmptyState
              title={
                opinions.length === 0
                  ? issueId
                    ? 'Ingen meninger om denne saken ennå'
                    : 'Ingen meninger er delt ennå'
                  : 'Ingen meninger matcher søket'
              }
              description={
                opinions.length === 0
                  ? issueId
                    ? 'Bli den første til å dele en mening om denne saken.'
                    : 'Når noen deler en holdning til en sak, vises innlegget her.'
                  : 'Prøv et annet søk eller filter.'
              }
              action={
                opinions.length === 0 && !issueId ? (
                  <div className="flex flex-wrap gap-x-4 gap-y-2">
                    <Link
                      href={routes.saker}
                      className="inline-flex min-h-11 items-center rounded-lg font-medium text-brand underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
                    >
                      Saker →
                    </Link>
                    <Link
                      href={routes.avstemninger}
                      className="inline-flex min-h-11 items-center rounded-lg font-medium text-brand underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
                    >
                      Se avstemninger →
                    </Link>
                  </div>
                ) : opinions.length > 0 ? (
                  <button type="button" onClick={resetFilters} className="min-h-11 rounded-lg border border-border bg-card px-4 text-sm font-semibold hover:bg-muted">Nullstill filtre</button>
                ) : undefined
              }
            />
          ) : (
            <ul className="space-y-3">
              {displayed.map(opinion => (
                <li key={opinion.id}><OpinionCard opinion={opinion} /></li>
              ))}
            </ul>
          ))}
        </div>
      </FadeIn>
    </DashboardPage>
  );
}
