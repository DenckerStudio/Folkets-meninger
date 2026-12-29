'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Loader2, TrendingDown, TrendingUp } from 'lucide-react';
import type { InteresseSignalerPayload } from '@/lib/admin/oppfanget/interesse-signaler/types';
import { cn } from '@/lib/utils';

function isInteressePayload(value: unknown): value is InteresseSignalerPayload {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as InteresseSignalerPayload;
  if (typeof candidate.unavailable !== 'boolean' || typeof candidate.stale !== 'boolean') {
    return false;
  }
  if (
    candidate.emptyTable !== undefined &&
    typeof candidate.emptyTable !== 'boolean'
  ) {
    return false;
  }
  return true;
}

const unavailablePayload: InteresseSignalerPayload = {
  collectedAtIso: null,
  collectedAtOslo: null,
  stale: false,
  emptyTable: false,
  signalNote: 'Interessesignal, ikke offentlig mening',
  windowHours: 48,
  unavailable: true,
  latestRun: null,
  trendRunAtIso: null,
};

function formatDelta(value: number | null): string {
  if (value === null) return '—';
  if (value === 0) return '0';
  return value > 0 ? `+${value}` : String(value);
}

function DeltaBadge({ value }: { value: number | null }) {
  if (value === null) {
    return <span className="text-muted-foreground">—</span>;
  }
  if (value === 0) {
    return <span className="text-muted-foreground tabular-nums">0</span>;
  }
  const positive = value > 0;
  const Icon = positive ? TrendingUp : TrendingDown;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 tabular-nums',
        positive ? 'text-brand' : 'text-destructive',
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {formatDelta(value)}
    </span>
  );
}

export function OppfangetInteresseSignalerPanel({
  apiPath = '/api/admin/oppfanget/interesse-signaler',
}: {
  apiPath?: string;
}) {
  const [data, setData] = useState<InteresseSignalerPayload | null>(null);
  const [pending, setPending] = useState(true);

  const load = useCallback(async () => {
    setPending(true);
    try {
      const res = await fetch(apiPath);
      if (!res.ok) {
        setData(unavailablePayload);
        return;
      }
      const json: unknown = await res.json();
      if (!isInteressePayload(json)) {
        setData(unavailablePayload);
        return;
      }
      setData({
        ...json,
        emptyTable: json.emptyTable ?? false,
      });
    } catch {
      setData(unavailablePayload);
    } finally {
      setPending(false);
    }
  }, [apiPath]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = data?.latestRun;
  const showTopics = run && !run.empty && run.topics.length > 0;

  return (
    <section
      className="space-y-4 rounded-xl border border-border bg-card p-4"
      data-testid="oppfanget-interesse-signaler"
      aria-labelledby="oppfanget-interesse-signaler-heading"
    >
      <div className="space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 id="oppfanget-interesse-signaler-heading" className="text-lg font-semibold text-foreground">
              Interessesignaler
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {data?.signalNote ?? 'Interessesignal, ikke offentlig mening'}. Viser aktivitet på Bluesky og i
              norske nyhetskilder de siste {data?.windowHours ?? 48} timene — ikke et mål på hva folk mener.
            </p>
          </div>
          {data?.collectedAtOslo ? (
            <p className="text-xs text-muted-foreground" data-testid="oppfanget-interesse-collected-at">
              Hentet {data.collectedAtOslo} (Oslo)
            </p>
          ) : null}
        </div>
        {data?.stale && data.latestRun && !data.unavailable && !pending ? (
          <p
            className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-foreground"
            role="status"
            data-testid="oppfanget-interesse-stale"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden />
            Dataene er eldre enn forventet. Innsamling kjører vanligvis omtrent hver sjette time.
          </p>
        ) : null}
        {data?.unavailable && !pending ? (
          <p className="text-sm text-muted-foreground" data-testid="oppfanget-interesse-unavailable">
            Interessesignaler er ikke tilgjengelige akkurat nå. Resten av Oppfanget fungerer som vanlig.
          </p>
        ) : null}
      </div>

      {pending ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Laster interessesignaler…
        </p>
      ) : null}

      {!pending && run?.possiblyIncomplete ? (
        <p className="text-xs text-muted-foreground">
          Merk: siste kjøring kan være ufullstendig i visningen fordi vi nådde grensen for antall rader fra kilden.
        </p>
      ) : null}

      {!pending && data?.emptyTable ? (
        <p className="text-sm text-muted-foreground" data-testid="oppfanget-interesse-table-empty">
          Ingen interessesignaler er lagret ennå. Når innsamlingen har kjørt, vises temaer her.
        </p>
      ) : null}

      {!pending && !data?.emptyTable && run?.empty ? (
        <p className="text-sm text-muted-foreground" data-testid="oppfanget-interesse-run-empty">
          Siste kjøring fant ingen tydelige temaer i vinduet.
        </p>
      ) : null}

      {!pending && !data?.emptyTable && !data?.unavailable && run && !run.empty && !showTopics ? (
        <p className="text-sm text-muted-foreground" data-testid="oppfanget-interesse-run-empty">
          Ingen temarader i siste kjøring.
        </p>
      ) : null}

      {showTopics ? (
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <caption className="sr-only">Temaer etter interessescore i siste kjøring</caption>
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th scope="col" className="px-2 py-2 font-medium">#</th>
                <th scope="col" className="px-2 py-2 font-medium">Tema</th>
                <th scope="col" className="px-2 py-2 font-medium">Score</th>
                <th scope="col" className="px-2 py-2 font-medium">Endring siste døgn</th>
                <th scope="col" className="px-2 py-2 font-medium">Bluesky</th>
                <th scope="col" className="px-2 py-2 font-medium">Nyheter</th>
              </tr>
            </thead>
            <tbody>
              {run.topics.map((topic) => (
                <tr key={topic.topic} className="border-b border-border/60" data-testid="oppfanget-interesse-topic-row">
                  <td className="px-2 py-2 tabular-nums text-muted-foreground">{topic.rank}</td>
                  <td className="px-2 py-2 text-foreground">{topic.topic}</td>
                  <td className="px-2 py-2 tabular-nums">{topic.interestScore}</td>
                  <td className="px-2 py-2">
                    <DeltaBadge value={topic.trend.interestScoreDelta} />
                  </td>
                  <td className="px-2 py-2 tabular-nums text-muted-foreground">
                    {topic.blueskyPosts} innlegg · {topic.blueskyEngagement} engasjement
                  </td>
                  <td className="px-2 py-2 tabular-nums text-muted-foreground">
                    {topic.newsItems} artikler · {topic.newsSources} kilder
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {showTopics && run.groups.length > 0 ? (
        <details className="rounded-lg border border-border bg-muted/20 p-3">
          <summary className="cursor-pointer text-sm font-medium text-foreground">
            AI-grupper (sekundær visning)
          </summary>
          <p className="mt-2 text-xs text-muted-foreground">
            Gruppering er omtrentlig og kan overlappe. Ett tema kan ligge i flere grupper. Tall for nyhetskilder
            vises ikke summert for grupper.
          </p>
          <ul className="mt-3 space-y-3">
            {run.groups.map((group) => (
              <li key={group.groupName} className="rounded-lg border border-border bg-background p-3 text-sm">
                <p className="font-medium text-foreground">{group.groupName}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Temaer: {group.memberTopics.join(', ') || '—'}
                </p>
                <p className="mt-2 tabular-nums text-muted-foreground">
                  Score {group.interestScore}{' '}
                  <span className="ml-2 inline-flex align-middle">
                    <DeltaBadge value={group.trend.interestScoreDelta} />
                  </span>
                  {' · '}
                  Bluesky {group.blueskyPosts} innlegg · Nyheter {group.newsItems} artikler
                </p>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}