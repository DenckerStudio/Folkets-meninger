import Link from 'next/link';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { Calendar } from 'lucide-react';
import {
  dedupeHoringerByIdAndTitle,
  fetchStortingetHoringer,
  sortHoringer,
  summarizeHoringer,
} from '@/lib/stortinget-horinger';
import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { EmptyState } from '@/components/dashboard/empty-state';
import HoringerList from '@/components/horinger/horinger-list';
import { PageHeader } from '@/components/page-header';
import {
  applyHoringStatusFilterToSearchParams,
  horingStatusFilterHadExplicitParam,
  resolveDefaultHoringStatusFilter,
  searchParamsRecordToUrlSearchParams,
} from '@/lib/horinger/status-filter';
import { routes } from '@/lib/routes';
import { buildPageMetadata } from '@/lib/seo/metadata';

type HoringerPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const dynamic = 'force-dynamic';

export const metadata = buildPageMetadata({
  title: 'Høringer',
  description:
    'Åpne og planlagte høringer fra Stortinget. Søk, filtrer og send innspill til saker under behandling.',
  canonicalPath: '/dashboard/horinger',
});

export default async function HoringerPage({ searchParams }: HoringerPageProps) {
  const resolvedSearchParams = await searchParams;
  let loadFailed = false;
  let hearings: Awaited<ReturnType<typeof fetchStortingetHoringer>> = [];
  try {
    hearings = await fetchStortingetHoringer();
  } catch (error) {
    loadFailed = true;
    console.error('Error fetching horinger:', error);
  }

  const uniqueHearings = sortHoringer(dedupeHoringerByIdAndTitle(hearings));
  const stats = summarizeHoringer(uniqueHearings);

  const statusParam =
    typeof resolvedSearchParams.status === 'string'
      ? resolvedSearchParams.status
      : Array.isArray(resolvedSearchParams.status)
        ? resolvedSearchParams.status[0]
        : undefined;

  if (!horingStatusFilterHadExplicitParam(statusParam ?? null)) {
    const defaultFilter = resolveDefaultHoringStatusFilter(stats.open);
    const nextParams = applyHoringStatusFilterToSearchParams(
      searchParamsRecordToUrlSearchParams(resolvedSearchParams),
      defaultFilter,
    );
    const qs = nextParams.toString();
    redirect(qs ? `${routes.horinger}?${qs}` : routes.horinger);
  }

  return (
    <DashboardPage className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader
          title="Høringer"
          description={
            stats.open > 0
              ? `${stats.open} aktive høringer. Finn en sak, se fristen og hvordan du kan bidra.`
              : 'Finn høringer, frister og dokumenter fra Stortinget.'
          }
        />
        <Link
          href={routes.kalender}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-lg border border-border px-4 text-sm font-medium text-brand hover:bg-muted sm:self-auto"
        >
          <Calendar className="h-4 w-4" aria-hidden />
          Se i kalender
        </Link>
      </div>

      {hearings.length === 0 ? (
        <EmptyState
          title={loadFailed ? "Klarte ikke å hente høringer" : "Ingen høringer tilgjengelig"}
          description={loadFailed ? "Stortingets åpne data svarer ikke akkurat nå. Prøv igjen om litt." : "Listen er tom akkurat nå. Se Stortingets høringsoversikt for flere opplysninger."}
          tone={loadFailed ? "error" : "empty"}
        />
      ) : (
        <Suspense
          fallback={
            <p className="text-sm text-muted-foreground">Laster høringsliste og filtre …</p>
          }
        >
          <HoringerList hearings={uniqueHearings} />
        </Suspense>
      )}
    </DashboardPage>
  );
}
