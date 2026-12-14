import Link from 'next/link';
import {
  formatRecommendationMetricsLine,
  formatRecommendationsGeneratedAtOslo,
  groupRecommendationsByKind,
} from '@/lib/admin/analytics/recommendations.shared';
import type { AdminRecommendationsLoadResult } from '@/lib/admin/analytics/recommendations.types';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

export type AdminRecommendationsCardState =
  | { status: 'loading' }
  | { status: 'error' }
  | AdminRecommendationsLoadResult;

type AdminRecommendationsCardProps = {
  state: AdminRecommendationsCardState;
};

function isLoadingState(
  state: AdminRecommendationsCardState,
): state is { status: 'loading' } {
  return 'status' in state && state.status === 'loading';
}

function isErrorState(state: AdminRecommendationsCardState): state is { status: 'error' } {
  return 'status' in state && state.status === 'error';
}

export function AdminRecommendationsCard({ state }: AdminRecommendationsCardProps) {
  if (isLoadingState(state)) {
    return (
      <div className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-sm">
        <h2 className="text-sm font-semibold text-foreground">Anbefalinger</h2>
        <p className="mt-2 text-sm text-muted-foreground" role="status">
          Laster anbefalinger …
        </p>
      </div>
    );
  }

  if (isErrorState(state)) {
    return (
      <div className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-sm">
        <h2 className="text-sm font-semibold text-foreground">Anbefalinger</h2>
        <p className="mt-2 text-sm text-muted-foreground" role="status">
          Kunne ikke laste anbefalinger akkurat nå.
        </p>
      </div>
    );
  }

  const load = state;

  if (!load.ready) {
    return (
      <div className="min-w-0 rounded-xl border border-dashed border-border bg-muted/20 p-4">
        <h2 className="text-sm font-semibold text-foreground">Anbefalinger</h2>
        <p className="mt-2 text-sm text-muted-foreground" role="status">
          Anbefalinger er ikke tilgjengelig i databasen ennå. En administrator må kjøre den ventende
          migrasjonen før de vises her.
        </p>
      </div>
    );
  }

  const snapshot = load.snapshot;
  const generatedLabel = snapshot
    ? formatRecommendationsGeneratedAtOslo(snapshot.generatedAt)
    : null;
  const groups = snapshot ? groupRecommendationsByKind(snapshot.items) : [];

  return (
    <div className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="space-y-1">
        <h2 className="text-sm font-semibold text-foreground">Anbefalinger</h2>
        <p className="text-xs text-muted-foreground">
          Lages automatisk hver morgen basert på besøkstallene.
        </p>
        {snapshot && generatedLabel ? (
          <p className="text-xs text-muted-foreground">
            Generert {generatedLabel} (Europe/Oslo) · modell: {snapshot.model}
          </p>
        ) : null}
      </div>

      {!snapshot || snapshot.items.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground" role="status">
          Ingen anbefalinger ennå
        </p>
      ) : (
        <div className="mt-5 min-w-0 space-y-6">
          {groups.map((group) => (
            <section key={group.kind} className="min-w-0 space-y-3" aria-labelledby={`rec-${group.kind}`}>
              <h3
                id={`rec-${group.kind}`}
                className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                {group.label}
              </h3>
              <ul className="min-w-0 space-y-4">
                {group.items.map((item, index) => {
                  const metricsLine = formatRecommendationMetricsLine(
                    item.metrics,
                    snapshot.periodDays,
                  );
                  const itemKey = `${group.kind}-${item.priority}-${index}`;
                  return (
                    <li key={itemKey} className="min-w-0 rounded-lg border border-border bg-muted/20 p-3">
                      <p className="break-words text-sm font-medium text-foreground">{item.title}</p>
                      <p className="mt-1 break-words text-sm text-muted-foreground">{item.reason}</p>
                      {metricsLine ? (
                        <p className="mt-2 break-words text-xs tabular-nums text-foreground">
                          {metricsLine}
                        </p>
                      ) : null}
                      {item.links.length > 0 ? (
                        <ul className="mt-3 flex min-w-0 flex-wrap gap-2">
                          {item.links.map((link) => (
                            <li key={`${itemKey}-${link.path}`}>
                              <Link
                                href={link.path}
                                className={cn(
                                  'inline-flex min-h-11 min-w-0 max-w-full items-center rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-brand hover:bg-muted/50',
                                  VURDER_FOCUS_RING,
                                )}
                              >
                                <span className="truncate">{link.label}</span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}