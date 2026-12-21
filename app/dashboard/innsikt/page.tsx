import type { Metadata } from 'next';
import Link from 'next/link';
import { BarChart3, ExternalLink, Info } from 'lucide-react';
import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { EmptyState } from '@/components/dashboard/empty-state';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { PageHeader } from '@/components/page-header';
import { InnsiktFolkMenerNaa } from '@/components/innsikt/innsikt-folk-mener-naa';
import { InnsiktKeyMetrics } from '@/components/innsikt/innsikt-key-metrics';
import { InnsiktPollFylke } from '@/components/innsikt/innsikt-poll-fylke';
import { InnsiktStanceExtremes } from '@/components/innsikt/innsikt-stance-extremes';
import { InnsiktUmamiWeekly } from '@/components/innsikt/innsikt-umami-weekly';
import { InnsiktWeeklyActivity } from '@/components/innsikt/innsikt-weekly-activity';
import { PUBLIC_STATS_DISCLAIMER } from '@/lib/government-stats/snapshot';
import { MIN_PUBLIC_AGGREGATE_N } from '@/lib/public-aggregate/constants';
import {
  HISTORIC_FOLK_BALLOT_ORDER,
  historicFolkBallotLabel,
  type HistoricFolkBallotSide,
} from '@/lib/public-aggregate/historic-folk-ballot-labels';
import { historicFolkPercents } from '@/lib/public-aggregate/historic-folk-percents';
import { POLL_BALLOT_RESULT_BAR_CLASS } from '@/lib/polls/ballot-buttons';
import { formatMediumDateTime } from '@/lib/format/date';
import { loadInnsiktPageData } from '@/lib/innsikt/load-page-data';
import { INNSIKT_NON_REPRESENTATIVE_DISCLAIMER } from '@/lib/innsikt/disclaimer';
import { loadCachedPublicListingVisibility } from '@/lib/public-pages/cached-listing-visibility';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { routes } from '@/lib/routes';

export const dynamic = 'force-dynamic';
export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const visibility = await loadCachedPublicListingVisibility();
  const indexable = visibility.innsikt;
  return buildPageMetadata({
    title: 'Åpen innsikt',
    description:
      'Nøkkeltall, holdninger, avstemninger og anonyme aggregater fra Folkets Meninger — med tydelig merking om ikke-representativt utvalg.',
    canonicalPath: '/dashboard/innsikt',
    robots: indexable ? undefined : { index: false, follow: true },
  });
}

const HISTORIC_BAR_CLASS: Record<HistoricFolkBallotSide, string> = {
  against: POLL_BALLOT_RESULT_BAR_CLASS.nei,
  abstain: POLL_BALLOT_RESULT_BAR_CLASS.blank,
  for: POLL_BALLOT_RESULT_BAR_CLASS.ja,
};

function historicCount(issue: { for: number; against: number; abstain: number }, side: HistoricFolkBallotSide) {
  switch (side) {
    case 'for':
      return issue.for;
    case 'against':
      return issue.against;
    case 'abstain':
      return issue.abstain;
    default: {
      const _exhaustive: never = side;
      return _exhaustive;
    }
  }
}

export default async function InnsiktPage() {
  const data = await loadInnsiktPageData();
  const snapshot = data.historicSnapshot;
  const showSupportPool =
    !data.supportPoolError && data.supportPool != null && data.supportPool.percent >= 0;

  return (
    <DashboardPage>
      <PageHeader
        title="Åpen innsikt"
        description="Anonyme aggregater fra brukere i appen: holdninger, avstemninger og sammenligning med Stortinget. Ingen persondata."
      />
      <div className="flex items-start gap-2 text-sm text-muted-foreground">
        <BarChart3 className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden />
        <p>
          Oppdatert {formatMediumDateTime(data.generatedAt)} · Kun saker med minst {MIN_PUBLIC_AGGREGATE_N}{' '}
          stemmer der det er relevant
        </p>
      </div>

      <SurfaceCard className="flex gap-3 p-4 text-sm" padded={false}>
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden />
        <p className="text-muted-foreground">{INNSIKT_NON_REPRESENTATIVE_DISCLAIMER}</p>
      </SurfaceCard>

      <InnsiktKeyMetrics
        keyCounts={data.summary?.keyCounts ?? null}
        supportPool={data.supportPool}
        showSupportPoolCard={showSupportPool}
      />

      <InnsiktFolkMenerNaa
        stanceIssues={data.summary?.folkMenerNow.stanceIssues ?? []}
        polls={data.folkMenerPolls}
        folkVsStortinget={data.folkVsStortinget}
      />

      <InnsiktWeeklyActivity buckets={data.summary?.weeklyActivity ?? []} />

      <InnsiktStanceExtremes summary={data.summary} />

      <InnsiktPollFylke sections={data.pollFylkeSections} />

      <InnsiktUmamiWeekly umami={data.umamiWeekly} />

      <section className="space-y-3" aria-labelledby="innsikt-historic-heading">
        <h2 id="innsikt-historic-heading" className="text-xl font-bold text-foreground sm:text-2xl">
          Historiske Nei/Blank/Ja-stemmer
        </h2>
        <p className="text-sm text-muted-foreground">{PUBLIC_STATS_DISCLAIMER}</p>

        {snapshot.issues.length === 0 ? (
          <EmptyState
            title="Ingen offentlig historikk ennå"
            description={`Vi publiserer aggregater her først når minst én sak har minst ${MIN_PUBLIC_AGGREGATE_N} anonyme stemmer. Inntil da er det ingenting å vise — du kan utforske saker eller stemme på avstemninger.`}
            action={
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
            }
          />
        ) : (
          <ul className="space-y-3 sm:space-y-4">
            {snapshot.issues.map((issue) => {
              const percents = historicFolkPercents(issue);

              return (
                <li
                  key={issue.stortingetIssueId}
                  className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="pr-4 font-semibold text-foreground">{issue.title}</h3>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                      {issue.total} stemmer
                    </span>
                  </div>

                  <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-muted">
                    {HISTORIC_FOLK_BALLOT_ORDER.map((side) => (
                      <div
                        key={side}
                        className={HISTORIC_BAR_CLASS[side]}
                        style={{ width: `${percents[side]}%` }}
                        title={`${historicFolkBallotLabel(side)} ${percents[side]}%`}
                      />
                    ))}
                  </div>

                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums text-muted-foreground">
                    {HISTORIC_FOLK_BALLOT_ORDER.map((side) => (
                      <span key={side}>
                        {historicFolkBallotLabel(side)}: {historicCount(issue, side)} ({percents[side]}
                        %)
                      </span>
                    ))}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-x-4 text-sm">
                    <Link
                      href={routes.sak(issue.stortingetIssueId)}
                      className="inline-flex min-h-11 items-center font-medium text-brand hover:underline"
                    >
                      Se sak →
                    </Link>
                    <a
                      href={issue.stortingetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center gap-1 text-muted-foreground hover:text-foreground"
                    >
                      Stortinget
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <p className="text-sm text-muted-foreground">
        <Link
          href={routes.apneData}
          className="inline-flex min-h-11 items-center font-medium text-brand underline-offset-2 hover:underline"
        >
          Dokumentasjon for åpent stemmetall-API →
        </Link>
      </p>
    </DashboardPage>
  );
}