'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Loader2, Search, TrendingDown, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type {
  InteresseFagSakView,
  InteresseSignalerPayload,
  InteresseTopicView,
} from '@/lib/admin/oppfanget/interesse-signaler/types';
import { routes } from '@/lib/routes';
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

function formatFagSakPeriod(issue: InteresseFagSakView): string {
  if (issue.dateFrom && issue.dateTo) return `${issue.dateFrom}–${issue.dateTo}`;
  if (issue.dateFrom) return `fra ${issue.dateFrom}`;
  if (issue.dateTo) return `til ${issue.dateTo}`;
  return '';
}

function formatFagSakSectorCounts(issue: InteresseFagSakView): string {
  const parts: string[] = [];
  if (issue.fagmedierItems != null) parts.push(`fag ${issue.fagmedierItems}`);
  if (issue.etatItems != null) parts.push(`etat ${issue.etatItems}`);
  if (issue.interesseorganisasjonItems != null) {
    parts.push(`interesseorg. ${issue.interesseorganisasjonItems}`);
  }
  return parts.length > 0 ? parts.join(' · ') : '—';
}

function formatSectorSourceCounts(topic: InteresseTopicView): string {
  const parts: string[] = [];
  if (topic.fagmedierItems != null) parts.push(`fag ${topic.fagmedierItems}`);
  if (topic.etatItems != null) parts.push(`etat ${topic.etatItems}`);
  if (topic.interesseorganisasjonItems != null) {
    parts.push(`interesseorg. ${topic.interesseorganisasjonItems}`);
  }
  if (parts.length > 0) return parts.join(' · ');
  if (topic.omrade?.trim()) {
    const sector = topic.kildetype?.trim()
      ? `${topic.omrade} (${topic.kildetype})`
      : topic.omrade;
    return sector;
  }
  return '—';
}

function InteresseTopicMobileCard({ topic }: { topic: InteresseTopicView }) {
  const sector = formatSectorSourceCounts(topic);
  return (
    <li
      className="rounded-lg border border-border bg-muted/20 p-3 text-sm"
      data-testid="oppfanget-interesse-topic-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 font-medium text-foreground">
          <span className="text-muted-foreground tabular-nums">#{topic.rank} </span>
          {topic.topic}
        </p>
        <p className="shrink-0 tabular-nums text-foreground">Score {topic.interestScore}</p>
      </div>
      <dl className="mt-2 space-y-2 text-xs">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <dt className="font-medium text-muted-foreground">Endring siste døgn</dt>
          <dd className="text-foreground">
            <DeltaBadge value={topic.trend.interestScoreDelta} />
          </dd>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <dt className="font-medium text-muted-foreground">Bluesky</dt>
          <dd className="text-right text-muted-foreground">
            {topic.blueskyPosts} innlegg · {topic.blueskyEngagement} engasjement
          </dd>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <dt className="font-medium text-muted-foreground">Nyheter</dt>
          <dd className="text-right text-muted-foreground">
            {topic.newsItems} artikler · {topic.newsSources} kilder
          </dd>
        </div>
        {sector !== '—' ? (
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <dt className="font-medium text-muted-foreground">Fag/etat</dt>
            <dd className="min-w-0 text-right text-muted-foreground">{sector}</dd>
          </div>
        ) : null}
      </dl>
    </li>
  );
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
  collapsible = false,
  defaultExpanded = false,
}: {
  apiPath?: string;
  collapsible?: boolean;
  defaultExpanded?: boolean;
}) {
  const router = useRouter();
  const [data, setData] = useState<InteresseSignalerPayload | null>(null);
  const [pending, setPending] = useState(true);
  const [sakssokBusyIssue, setSakssokBusyIssue] = useState<string | null>(null);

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

  const startSakssok = useCallback(
    async (issueName: string) => {
      const trimmed = issueName.trim();
      if (trimmed.length < 3) return;
      setSakssokBusyIssue(trimmed);
      try {
        const res = await fetch('/api/admin/research/sakssok', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ problem_statement: trimmed }),
        });
        const json = (await res.json()) as { dossier?: { id: string }; message?: string };
        if (!res.ok || !json.dossier?.id) return;
        router.push(
          `${routes.adminResearch}?view=sakssok&dossier=${encodeURIComponent(json.dossier.id)}`,
        );
      } finally {
        setSakssokBusyIssue(null);
      }
    },
    [router],
  );

  const run = data?.latestRun;
  const showTopics = run && !run.empty && run.topics.length > 0;
  const showFagSaker = run && !run.empty && (run.fagSaker?.length ?? 0) > 0;

  const inner = (
    <>
      <div className="space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            {!collapsible ? (
              <h2 id="oppfanget-interesse-signaler-heading" className="text-lg font-semibold text-foreground">
                Interessesignaler
              </h2>
            ) : null}
            <p className={cn('text-sm text-muted-foreground', !collapsible && 'mt-1')}>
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
        <>
          <ul className="space-y-2 md:hidden" data-testid="oppfanget-interesse-topic-cards">
            {run.topics.map((topic) => (
              <InteresseTopicMobileCard key={topic.topic} topic={topic} />
            ))}
          </ul>
          <div className="hidden w-full min-w-0 md:block" data-testid="oppfanget-interesse-topics-table">
            <table className="w-full table-fixed text-left text-sm">
              <caption className="sr-only">Temaer etter interessescore i siste kjøring</caption>
              <colgroup>
                <col className="w-[2.25rem]" />
                <col className="w-[20%]" />
                <col className="w-[3.25rem]" />
                <col className="w-[5.5rem]" />
                <col className="w-[19%]" />
                <col className="w-[17%]" />
                <col className="w-[22%]" />
              </colgroup>
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th scope="col" className="px-2 py-2 font-medium">
                    #
                  </th>
                  <th scope="col" className="px-2 py-2 font-medium">
                    Tema
                  </th>
                  <th scope="col" className="px-2 py-2 font-medium">
                    Score
                  </th>
                  <th scope="col" className="px-2 py-2 font-medium leading-snug">
                    Siste døgn
                  </th>
                  <th scope="col" className="px-2 py-2 font-medium leading-snug">
                    Bluesky
                  </th>
                  <th scope="col" className="px-2 py-2 font-medium leading-snug">
                    Nyheter
                  </th>
                  <th scope="col" className="px-2 py-2 font-medium leading-snug">
                    Fag/etat
                  </th>
                </tr>
              </thead>
              <tbody>
                {run.topics.map((topic) => (
                  <tr
                    key={topic.topic}
                    className="border-b border-border/60"
                    data-testid="oppfanget-interesse-topic-row"
                  >
                    <td className="px-2 py-2 tabular-nums text-muted-foreground">{topic.rank}</td>
                    <td className="break-words px-2 py-2 text-foreground">{topic.topic}</td>
                    <td className="px-2 py-2 tabular-nums">{topic.interestScore}</td>
                    <td className="px-2 py-2">
                      <DeltaBadge value={topic.trend.interestScoreDelta} />
                    </td>
                    <td className="break-words px-2 py-2 text-muted-foreground">
                      {topic.blueskyPosts} innlegg · {topic.blueskyEngagement} engasjement
                    </td>
                    <td className="break-words px-2 py-2 text-muted-foreground">
                      {topic.newsItems} artikler · {topic.newsSources} kilder
                    </td>
                    <td className="break-words px-2 py-2 text-xs leading-snug text-muted-foreground">
                      {formatSectorSourceCounts(topic)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      {showFagSaker && run ? (
        <div
          className="space-y-3"
          data-testid="oppfanget-interesse-fag-saker"
        >
          <div>
            <h3 className="text-base font-semibold text-foreground">
              Saker som går igjen i fagmediene (siste 30 dager)
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Gjentakende problemstillinger fra fagmedier — ikke blandet med Bluesky/nyhetstemaer over.
            </p>
          </div>
          <ul className="space-y-3">
            {run.fagSaker.map((issue) => (
              <li
                key={issue.issueName}
                className="rounded-lg border border-border bg-muted/20 p-3"
                data-testid="oppfanget-interesse-fag-sak-row"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <p className="font-medium text-foreground">
                      <span className="text-muted-foreground tabular-nums">#{issue.rank} </span>
                      {issue.issueName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {issue.topicCategory ? (
                        <span>Kategori: {issue.topicCategory}</span>
                      ) : null}
                      {issue.topicCategory && issue.outlets.length > 0 ? ' · ' : null}
                      {issue.outlets.length > 0 ? (
                        <span>Utgaver: {issue.outlets.join(', ')}</span>
                      ) : null}
                      {formatFagSakPeriod(issue) ? (
                        <span>
                          {(issue.topicCategory || issue.outlets.length > 0) ? ' · ' : ''}
                          Periode {formatFagSakPeriod(issue)}
                        </span>
                      ) : null}
                    </p>
                    <p className="text-xs tabular-nums text-muted-foreground">
                      Score {issue.interestScore}{' '}
                      <span className="ml-1 inline-flex align-middle">
                        <DeltaBadge value={issue.trend.interestScoreDelta} />
                      </span>
                      {' · '}
                      {issue.newsItems} artikler · {issue.newsSources} utgaver ·{' '}
                      {formatFagSakSectorCounts(issue)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-11 shrink-0"
                    disabled={sakssokBusyIssue === issue.issueName}
                    data-testid="oppfanget-interesse-fag-sak-sakssok"
                    onClick={() => void startSakssok(issue.issueName)}
                  >
                    {sakssokBusyIssue === issue.issueName ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    ) : (
                      <Search className="mr-1.5 h-4 w-4" aria-hidden />
                    )}
                    Åpne i Sakssøk
                  </Button>
                </div>
                {issue.articles.length > 0 ? (
                  <ul className="mt-3 space-y-2 border-t border-border/60 pt-3 text-sm">
                    {issue.articles.map((article) => (
                      <li key={`${article.url}-${article.tittel}`}>
                        <a
                          href={article.url}
                          className="text-brand underline-offset-2 hover:underline"
                          target="_blank"
                          rel="noreferrer noopener"
                        >
                          {article.tittel}
                        </a>
                        <span className="text-muted-foreground">
                          {article.kilde ? ` · ${article.kilde}` : ''}
                          {article.dato ? ` · ${article.dato}` : ''}
                          {article.kildetype ? ` (${article.kildetype})` : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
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
    </>
  );

  if (collapsible) {
    return (
      <section
        className="rounded-xl border border-border bg-card p-4"
        data-testid="oppfanget-interesse-signaler"
        aria-labelledby="oppfanget-interesse-signaler-heading"
      >
        <details open={defaultExpanded} className="group">
          <summary className="cursor-pointer list-none text-lg font-semibold text-foreground marker:content-none [&::-webkit-details-marker]:hidden">
            <span id="oppfanget-interesse-signaler-heading">Interessesignaler</span>
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              <span className="group-open:hidden">(klikk for å utvide)</span>
              <span className="hidden group-open:inline">(klikk for å lukke)</span>
            </span>
          </summary>
          <div className="mt-4 space-y-4">{inner}</div>
        </details>
      </section>
    );
  }

  return (
    <section
      className="space-y-4 rounded-xl border border-border bg-card p-4"
      data-testid="oppfanget-interesse-signaler"
      aria-labelledby="oppfanget-interesse-signaler-heading"
    >
      {inner}
    </section>
  );
}