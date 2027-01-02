import { POLL_FYLKE_MIN_VOTES } from '@/lib/polls/norway-counties';
import { POLL_FYLKE_HIDDEN_UNTIL_VOTE_MESSAGE } from '@/lib/polls/poll-distribution-reveal';
import type { PollFylkeTotals } from '@/lib/polls/types';
import { publicCountyChartRows } from '@/lib/polls/county-result-chart';
import { PollCountyResultsChart } from '@/components/polls/poll-county-results-chart';

type PollResultViewProps = {
  byFylke: PollFylkeTotals[];
  hiddenUntilVote?: boolean;
};

export function PollResultView({ byFylke, hiddenUntilVote = false }: PollResultViewProps) {
  if (hiddenUntilVote) {
    return <p className="text-sm text-muted-foreground">{POLL_FYLKE_HIDDEN_UNTIL_VOTE_MESSAGE}</p>;
  }
  const rows = publicCountyChartRows(byFylke, hiddenUntilVote);
  if (rows.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Fylkesresultater vises når nok anonyme stemmer er samlet (minst {POLL_FYLKE_MIN_VOTES} per fylke).
      </p>
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-xs leading-relaxed text-muted-foreground">
        Viser avgitte stemmer med registrert fylke, ikke representative målinger. Vi viser ikke resultater for kommuner.
        Fylker med for få stemmer vises ikke.
      </p>
      <PollCountyResultsChart rows={rows} />
    </div>
  );
}
