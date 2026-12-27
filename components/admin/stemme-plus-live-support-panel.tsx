import { SupportPoolHeart } from '@/components/stemme-plus/support-pool-heart';
import type { StemmePlusSupportSnapshot } from '@/lib/admin/users/stemme-plus-support-snapshot';
import {
  formatSupportPoolAmountLine,
  supportPoolRemainingMessage,
} from '@/lib/stemme-plus/support-pool-format';

export function StemmePlusLiveSupportPanel({ snapshot }: { snapshot: StemmePlusSupportSnapshot }) {
  if (snapshot.dataMissing) {
    return (
      <section
        className="rounded-xl border border-border bg-muted/20 p-4"
        aria-labelledby="stemme-plus-live-support-title"
        data-testid="stemme-plus-live-support"
      >
        <h3 id="stemme-plus-live-support-title" className="text-sm font-semibold text-foreground">
          Støttemål (faktiske tall)
        </h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Innsamlingstall fra databasen er ikke tilgjengelig i dette miljøet (mangler tjenestetilgang).
        </p>
      </section>
    );
  }

  if (!snapshot.pool) {
    return (
      <section
        className="rounded-xl border border-border bg-card p-4"
        aria-labelledby="stemme-plus-live-support-title"
        data-testid="stemme-plus-live-support"
      >
        <h3 id="stemme-plus-live-support-title" className="text-sm font-semibold text-foreground">
          Støttemål (faktiske tall)
        </h3>
        <p className="mt-2 text-sm text-muted-foreground">Ingen aktivt støttemål er registrert.</p>
      </section>
    );
  }

  const breakdown = snapshot.breakdown;

  return (
    <section
      className="space-y-4"
      aria-labelledby="stemme-plus-live-support-title"
      data-testid="stemme-plus-live-support"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h3 id="stemme-plus-live-support-title" className="text-sm font-semibold text-foreground">
          Støttemål (faktiske tall)
        </h3>
        <span className="rounded-full bg-brand/10 px-2 py-0.5 text-xs font-medium text-brand">
          Fra databasen
        </span>
      </div>
      <SupportPoolHeart pool={snapshot.pool} className="max-w-md" />
      <p className="text-sm text-muted-foreground">
        {formatSupportPoolAmountLine(snapshot.pool.raised_nok, snapshot.pool.target_amount_nok)} ·{' '}
        {supportPoolRemainingMessage(snapshot.pool.remaining_nok, snapshot.pool.percent)}
      </p>
      {breakdown ? (
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div className="rounded-lg border border-border bg-card p-3">
            <dt className="text-muted-foreground">Månedlige bidrag</dt>
            <dd className="font-medium text-foreground">
              {breakdown.monthlyNok.toLocaleString('nb-NO')} kr
            </dd>
          </div>
          <div className="rounded-lg border border-border bg-card p-3">
            <dt className="text-muted-foreground">Engangsbidrag</dt>
            <dd className="font-medium text-foreground">
              {breakdown.oneTimeNok.toLocaleString('nb-NO')} kr
            </dd>
          </div>
        </dl>
      ) : (
        <p className="text-sm text-muted-foreground">Fordeling mellom bidragstyper kunne ikke lastes.</p>
      )}
    </section>
  );
}