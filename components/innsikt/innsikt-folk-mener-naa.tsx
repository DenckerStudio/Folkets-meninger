import { MIN_PUBLIC_AGGREGATE_N } from '@/lib/public-aggregate/constants';
import Link from 'next/link';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { PollBallotDistributionBarDisplay } from '@/components/polls/poll-ballot-distribution-bar';
import { publicPollBallotTotalsContainPerChoiceCounts } from '@/lib/public-aggregate/poll-ballot-public-totals';
import { POLL_PUBLIC_AGGREGATE_BELOW_THRESHOLD_LABEL } from '@/lib/public-aggregate/poll-public-output';
import { NonRepresentativeNotice } from '@/components/trust/non-representative-notice';
import type { StanceIssueAggregate } from '@/lib/innsikt/stance-extremes';
import type { InnsiktFolkMenerPollCard } from '@/lib/innsikt/load-page-data';
import type { InnsiktFolkVsStortingetRow } from '@/lib/innsikt/folk-vs-stortinget-rows';
import { routes } from '@/lib/routes';

function StanceBar({ issue }: { issue: StanceIssueAggregate }) {
  const total = issue.engaged;
  const enigPct = total > 0 ? Math.round((issue.enig / total) * 100) : 0;
  const uenigPct = total > 0 ? Math.round((issue.uenig / total) * 100) : 0;

  return (
    <li className="rounded-xl border border-border bg-card p-4">
      <Link
        href={routes.sak(issue.issueId)}
        className="inline-flex min-h-11 items-center font-semibold text-foreground hover:text-brand hover:underline"
      >
        {issue.title}
      </Link>
      <StanceSplitBar enigPct={enigPct} uenigPct={uenigPct} />
      <p className="mt-2 text-xs tabular-nums text-muted-foreground">
        Enig {enigPct} % · Uenig {uenigPct} % · {total} holdninger
      </p>
    </li>
  );
}

function StanceSplitBar({ enigPct, uenigPct }: { enigPct: number; uenigPct: number }) {
  return (
    <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-muted" aria-hidden>
      <div className="h-full bg-brand" style={{ width: `${enigPct}%` }} />
      <div className="h-full bg-destructive/80" style={{ width: `${uenigPct}%` }} />
    </div>
  );
}

function AlignmentCompact({ row }: { row: InnsiktFolkVsStortingetRow }) {
  const model = row.model;
  return (
    <li className="rounded-xl border border-border bg-card p-4 sm:p-5">
      <Link
        href={routes.sak(row.issueId)}
        className="inline-flex min-h-11 items-center font-semibold text-foreground hover:text-brand hover:underline"
      >
        {row.title}
      </Link>
      {model.headline ? (
        <p className="mt-2 text-sm font-medium text-foreground">{model.headline}</p>
      ) : null}
      {model.summary ? (
        <p className="mt-1 text-sm text-muted-foreground">{model.summary}</p>
      ) : null}
      <Link
        href={routes.sak(row.issueId)}
        className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline"
      >
        Se sammenligning på sakssiden →
      </Link>
    </li>
  );
}

type InnsiktFolkMenerNaaProps = {
  stanceIssues: StanceIssueAggregate[];
  polls: InnsiktFolkMenerPollCard[];
  folkVsStortinget: InnsiktFolkVsStortingetRow[];
};

export function InnsiktFolkMenerNaa({
  stanceIssues,
  polls,
  folkVsStortinget,
}: InnsiktFolkMenerNaaProps) {
  const hasContent =
    stanceIssues.length > 0 || polls.length > 0 || folkVsStortinget.length > 0;

  return (
    <section className="space-y-4" aria-labelledby="innsikt-folk-mener-heading">
      <div className="space-y-2">
        <h2 id="innsikt-folk-mener-heading" className="text-xl font-bold text-foreground sm:text-2xl">
          Folket mener nå
        </h2>
        <p className="text-sm text-muted-foreground">
          Dagens holdninger (enig/uenig) og resultater fra åpne avstemninger — sammen med sammenligning
          mot Stortingets vedtak der det finnes data.
        </p>
        <NonRepresentativeNotice />
      </div>

      {!hasContent ? (
        <SurfaceCard className="p-4 text-sm text-muted-foreground" padded={false}>
          Ingen aggregater å vise ennå. Når nok brukere har deltatt, dukker holdninger og avstemninger
          opp her.
        </SurfaceCard>
      ) : null}

      {stanceIssues.length > 0 ? (
        <div className="space-y-3">
          <h3 className="text-base font-semibold text-foreground">Holdninger på saker</h3>
          <ul className="space-y-3">
            {stanceIssues.map((issue) => (
              <StanceBar key={issue.issueId} issue={issue} />
            ))}
          </ul>
        </div>
      ) : null}

      {polls.length > 0 ? (
        <div className="space-y-3">
          <h3 className="text-base font-semibold text-foreground">Avstemninger</h3>
          <ul className="space-y-4">
            {polls.map((poll) => {
              const showDistribution = publicPollBallotTotalsContainPerChoiceCounts(poll.totals);
              return (
                <li key={poll.pollId} className="rounded-xl border border-border bg-card p-4">
                  <Link
                    href={routes.poll(poll.pollId)}
                    className="inline-flex min-h-11 items-center font-semibold text-foreground hover:text-brand hover:underline"
                  >
                    {poll.title}
                  </Link>
                  {showDistribution ? (
                    <PollBallotDistributionBarDisplay
                      totals={poll.totals}
                      votingOpen={poll.votingOpen}
                      hasVoted={false}
                      className="mt-3"
                    />
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">
                      {poll.votingOpen || poll.totals.total >= MIN_PUBLIC_AGGREGATE_N
                        ? 'Fordelingen er ikke publisert her ennå.'
                        : POLL_PUBLIC_AGGREGATE_BELOW_THRESHOLD_LABEL}
                    </p>
                  )}
                  <p className="mt-2 text-xs tabular-nums text-muted-foreground">
                    {poll.totals.total > 0 ? `${poll.totals.total} stemmer totalt` : null}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {folkVsStortinget.length > 0 ? (
        <div className="space-y-3">
          <h3 className="text-base font-semibold text-foreground">Folket vs. Stortingets vedtak</h3>
          <ul className="space-y-3">
            {folkVsStortinget.map((row) => (
              <AlignmentCompact key={row.issueId} row={row} />
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}