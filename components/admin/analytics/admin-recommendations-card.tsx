'use client';

import Link from 'next/link';
import { PublicSiteLink } from '@/components/admin/public-site-link';
import {
  formatRecommendationMetricsLine,
  formatRecommendationsGeneratedAtOslo,
  groupRecommendationsByKind,
} from '@/lib/admin/analytics/recommendations.shared';
import {
  mapRecommendationActions,
  mapRecommendationActionsFallback,
  type AdminStatistikkTabAction,
  type RecommendationMappedAction,
} from '@/lib/admin/analytics/recommendation-actions';
import type { AdminRecommendationsLoadResult } from '@/lib/admin/analytics/recommendations.types';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

export type AdminRecommendationsCardState =
  | { status: 'loading' }
  | { status: 'error' }
  | AdminRecommendationsLoadResult;

type AdminRecommendationsCardProps = {
  state: AdminRecommendationsCardState;
  onStatTabRequest?: (tab: AdminStatistikkTabAction) => void;
  compact?: boolean;
  onRetry?: () => void;
};

function isLoadingState(
  state: AdminRecommendationsCardState,
): state is { status: 'loading' } {
  return 'status' in state && state.status === 'loading';
}

function isErrorState(state: AdminRecommendationsCardState): state is { status: 'error' } {
  return 'status' in state && state.status === 'error';
}

function actionButtonClass(variant: 'primary' | 'secondary'): string {
  return cn(
    'inline-flex min-h-11 min-w-0 max-w-full items-center justify-center rounded-lg px-3 py-2 text-xs font-medium sm:text-sm',
    VURDER_FOCUS_RING,
    variant === 'primary'
      ? 'bg-brand text-brand-foreground hover:bg-brand/90'
      : 'border border-border bg-card text-foreground hover:bg-muted/50',
  );
}

function RecommendationActionControl({
  action,
  onStatTabRequest,
}: {
  action: RecommendationMappedAction;
  onStatTabRequest?: (tab: AdminStatistikkTabAction) => void;
}) {
  if (action.type === 'stat_tab') {
    return (
      <button
        type="button"
        onClick={() => onStatTabRequest?.(action.tab)}
        className={actionButtonClass(action.variant)}
      >
        <span className="truncate">{action.label}</span>
      </button>
    );
  }

  const adminAppLink =
    action.href.startsWith('/dashboard/admin') || action.href.startsWith('/api/');

  if (action.href.startsWith('/api/')) {
    return (
      <a href={action.href} className={actionButtonClass(action.variant)}>
        <span className="truncate">{action.label}</span>
      </a>
    );
  }

  if (!adminAppLink) {
    return (
      <PublicSiteLink href={action.href} className={actionButtonClass(action.variant)}>
        <span className="truncate">{action.label}</span>
      </PublicSiteLink>
    );
  }

  return (
    <Link href={action.href} className={actionButtonClass(action.variant)}>
      <span className="truncate">{action.label}</span>
    </Link>
  );
}

export function AdminRecommendationsCard({ state, onStatTabRequest, compact=false, onRetry }: AdminRecommendationsCardProps) {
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
        {onRetry && <button type="button" onClick={onRetry} className="mt-2 min-h-11 rounded-lg border border-border px-3 text-sm font-medium">Prøv igjen</button>}
      </div>
    );
  }

  const load = state;

  if (!load.ready) {
    return null;
  }

  const snapshot = load.snapshot;
  const generatedLabel = snapshot
    ? formatRecommendationsGeneratedAtOslo(snapshot.generatedAt)
    : null;
  const selected = snapshot ? (compact ? [...snapshot.items].sort((a,b)=>a.priority-b.priority).slice(0,3) : snapshot.items) : [];
  const groups = groupRecommendationsByKind(selected);

  return (
    <div className={cn("min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm", !compact && "lg:sticky lg:top-4 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto")}>
      <div className="space-y-1">
        <h2 className="text-sm font-semibold text-foreground">Anbefalinger</h2>
        <p className="text-xs text-muted-foreground">
          Lages automatisk hver morgen basert på besøkstallene. Forslag, ikke publiserte beslutninger.
        </p>
        {snapshot && generatedLabel ? (
          <p className="text-xs text-muted-foreground">Generert {generatedLabel} (Europe/Oslo)</p>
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
                  const mapped = mapRecommendationActions(item);
                  const actions =
                    mapped.length > 0 ? mapped : mapRecommendationActionsFallback(item.links);
                  return (
                    <li key={itemKey} className="min-w-0 rounded-lg border border-border bg-muted/20 p-3">
                      <p className="break-words text-sm font-medium text-foreground">{item.title}</p>
                      <p className="mt-1 break-words text-sm text-muted-foreground">{item.reason}</p>
                      {metricsLine ? (
                        <p className="mt-2 break-words text-xs tabular-nums text-foreground">
                          {metricsLine}
                        </p>
                      ) : null}
                      {actions.length > 0 ? (
                        <ul className="mt-3 flex min-w-0 flex-wrap gap-2">
                          {actions.map((action) => (
                            <li key={`${itemKey}-${action.type}-${action.label}`} className="min-w-0 max-w-full">
                              <RecommendationActionControl
                                action={action}
                                onStatTabRequest={onStatTabRequest}
                              />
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
      {compact && snapshot && snapshot.items.length > selected.length && <p className="mt-4 text-sm text-muted-foreground">Viser {selected.length} av {snapshot.items.length} forslag. <Link href="/dashboard/admin/statistikk" className="font-medium text-brand hover:underline">Mer i statistikk</Link></p>}
    </div>
  );
}