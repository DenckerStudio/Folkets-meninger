import { SurfaceCard } from '@/components/dashboard/surface-card';
import { formatNumber } from '@/lib/utils';
import type { PublicInsightKeyCounts } from '@/lib/innsikt/public-insight-summary';
import type { ActiveSupportPool } from '@/lib/stemme-plus/support-pool-types';

type InnsiktKeyMetricsProps = {
  keyCounts: PublicInsightKeyCounts | null;
  supportPool: ActiveSupportPool | null;
  showSupportPoolCard: boolean;
};

function MetricCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <SurfaceCard className="p-4 sm:p-5" padded={false}>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">{value}</p>
      {hint ? <p className="mt-1 text-sm text-muted-foreground">{hint}</p> : null}
    </SurfaceCard>
  );
}

export function InnsiktKeyMetrics({
  keyCounts,
  supportPool,
  showSupportPoolCard,
}: InnsiktKeyMetricsProps) {
  const counts = keyCounts ?? {
    stanceEngagedTotal: 0,
    pollVotesTotal: 0,
    openPolls: 0,
    activeTopics: 0,
  };

  const participationTotal = counts.stanceEngagedTotal + counts.pollVotesTotal;

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 sm:gap-4">
      <MetricCard
        label="Stemmer og holdninger"
        value={formatNumber(participationTotal)}
        hint="Summerte enig/uenig-holdninger og avstemningsstemmer"
      />
      <MetricCard
        label="Åpne avstemninger"
        value={formatNumber(counts.openPolls)}
      />
      <MetricCard
        label="Aktive temaer"
        value={formatNumber(counts.activeTopics)}
        hint="Publiserte temaer under «Dette snakkes det om»"
      />
      {showSupportPoolCard && supportPool ? (
        <MetricCard
          label="Støttepool"
          value={`${Math.round(supportPool.percent)} %`}
          hint={supportPool.title}
        />
      ) : null}
    </div>
  );
}