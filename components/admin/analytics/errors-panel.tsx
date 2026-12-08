import { formatDate } from '@/lib/format/date';
import type { AdminAnalyticsOverview } from '@/lib/admin/analytics/overview';
import type { AdminHttpErrorsOverview } from '@/lib/admin/analytics/http-errors';
import { AnalyticsCollectionDisabled } from '@/components/admin/analytics/analytics-collection-disabled';
import { ResponsiveRankedTable } from '@/components/admin/analytics/responsive-ranked-table';

type AppErrorRow = NonNullable<AdminAnalyticsOverview['traffic']>['topAppErrors'][number];

function formatBucketDateNb(raw: string): string {
  const trimmed = raw.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (!match) {
    return trimmed;
  }
  const isoDay = `${match[1]}-${match[2]}-${match[3]}T12:00:00`;
  const date = new Date(isoDay);
  if (Number.isNaN(date.getTime())) {
    return trimmed;
  }
  return formatDate(date, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

type ErrorsPanelProps = {
  collectionEnabled: boolean;
  appLoading: boolean;
  appError: boolean;
  appReady: boolean;
  appErrors: AppErrorRow[];
  edge: AdminHttpErrorsOverview | null;
  edgeLoading: boolean;
  edgeError: boolean;
};

export function ErrorsPanel({
  collectionEnabled,
  appLoading,
  appError,
  appReady,
  appErrors,
  edge,
  edgeLoading,
  edgeError,
}: ErrorsPanelProps) {
  return (
    <div className="min-w-0 space-y-8">
      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">Fra serveren</h2>
          <p className="text-sm text-muted-foreground">
            Aggregerte statuskoder fra tilgangslogger. Inkluderer crawlere med mindre de er merket
            som bot.
          </p>
        </div>
        {edgeLoading ? (
          <p className="text-sm text-muted-foreground" role="status">
            Laster serverstatistikk …
          </p>
        ) : null}
        {edgeError ? (
          <p className="text-sm text-destructive" role="alert">
            Kunne ikke laste serverstatistikk.
          </p>
        ) : null}
        {edge && !edge.ready ? (
          <p
            className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-foreground"
            role="status"
          >
            Feilstatistikk fra serveren er ikke satt opp ennå.
          </p>
        ) : null}
        {edge?.ready ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Feilforespørsler siste {edge.days} dager:{' '}
              {edge.errorRowCountHuman.toLocaleString('nb-NO')} (menneskelig) ·{' '}
              {edge.errorRowCountBot.toLocaleString('nb-NO')} (bot)
            </p>
            {edge.statusClasses.length > 0 ? (
              <ResponsiveRankedTable
                title="Statusklasser fra serveren"
                nameLabel="Statusklasse"
                valueLabel="Antall"
                nameMono={false}
                rows={edge.statusClasses.map((row) => ({
                  id: row.statusClass,
                  name: row.statusClass,
                  value: row.requestCount,
                }))}
              />
            ) : (
              <p className="text-sm text-muted-foreground" role="status">
                Ingen rader fra serveren ennå.
              </p>
            )}
            {edge.fiveXxByDay.length > 0 ? (
              <ResponsiveRankedTable
                title="5xx per dag fra serveren"
                nameLabel="Dato"
                valueLabel="5xx"
                nameMono={false}
                rows={edge.fiveXxByDay.map((row) => ({
                  id: row.bucketDate,
                  name: formatBucketDateNb(row.bucketDate),
                  value: row.requestCount,
                }))}
              />
            ) : null}
            {edge.top404.length > 0 ? (
              <div>
                <h3 className="mb-3 text-sm font-semibold text-foreground">Topp 404 fra serveren</h3>
                <ul className="divide-y divide-border rounded-xl border border-border sm:hidden">
                  {edge.top404.map((row) => (
                    <li
                      key={`${row.host}:${row.pathTemplate}`}
                      className="space-y-1 px-3 py-3"
                    >
                      <div className="flex min-h-11 items-center justify-between gap-3">
                        <p
                          className="min-w-0 flex-1 truncate font-mono text-xs text-foreground"
                          title={row.pathTemplate}
                        >
                          {row.pathTemplate}
                        </p>
                        <p className="shrink-0 text-sm font-medium tabular-nums text-foreground">
                          {row.requestCount.toLocaleString('nb-NO')}
                        </p>
                      </div>
                      <p className="truncate text-xs text-muted-foreground" title={row.host || '—'}>
                        {row.host || '—'}
                      </p>
                    </li>
                  ))}
                </ul>
                <div className="hidden overflow-x-auto rounded-xl border border-border sm:block">
                  <table className="min-w-full text-sm">
                    <caption className="sr-only">Topp 404 fra serveren</caption>
                    <thead>
                      <tr className="border-b border-border bg-muted/40 text-left">
                        <th scope="col" className="px-4 py-2.5 font-medium text-muted-foreground">
                          Sti
                        </th>
                        <th scope="col" className="px-4 py-2.5 font-medium text-muted-foreground">
                          Vert
                        </th>
                        <th
                          scope="col"
                          className="px-4 py-2.5 text-right font-medium text-muted-foreground"
                        >
                          404
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {edge.top404.map((row) => (
                        <tr
                          key={`${row.host}:${row.pathTemplate}`}
                          className="border-b border-border last:border-0"
                        >
                          <td
                            className="max-w-[20rem] truncate px-4 py-2.5 font-mono text-xs text-foreground sm:text-sm"
                            title={row.pathTemplate}
                          >
                            {row.pathTemplate}
                          </td>
                          <td className="px-4 py-2.5 text-muted-foreground">{row.host || '—'}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-foreground">
                            {row.requestCount.toLocaleString('nb-NO')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">Fra app</h2>
          <p className="text-sm text-muted-foreground">
            Anonyme feilhendelser fra 404-sider og utvalgte API-ruter. Dekker ikke all
            servertrafikk.
          </p>
        </div>
        {!collectionEnabled ? <AnalyticsCollectionDisabled /> : null}
        {collectionEnabled && appLoading ? (
          <p className="text-sm text-muted-foreground" role="status">
            Laster app-feil …
          </p>
        ) : null}
        {collectionEnabled && appError ? (
          <p className="text-sm text-destructive" role="alert">
            Kunne ikke laste app-feil.
          </p>
        ) : null}
        {collectionEnabled && !appLoading && !appError && !appReady ? (
          <p
            className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-foreground"
            role="status"
          >
            App-feilstatistikk er ikke klar i databasen ennå.
          </p>
        ) : null}
        {collectionEnabled && appReady && appErrors.length === 0 ? (
          <p className="text-sm text-muted-foreground" role="status">
            Ingen app-feil registrert siste 30 dager.
          </p>
        ) : null}
        {collectionEnabled && appReady && appErrors.length > 0 ? (
          <div>
            <h3 className="mb-3 text-sm font-semibold text-foreground">Topp app-feil siste 30 dager</h3>
            <ul className="divide-y divide-border rounded-xl border border-border sm:hidden">
              {appErrors.map((row) => (
                <li key={`${row.path}:${row.status}`} className="space-y-1 px-3 py-3">
                  <div className="flex min-h-11 items-center justify-between gap-3">
                    <p
                      className="min-w-0 flex-1 truncate font-mono text-xs text-foreground"
                      title={row.path}
                    >
                      {row.path}
                    </p>
                    <p className="shrink-0 text-sm font-medium tabular-nums text-foreground">
                      {row.count.toLocaleString('nb-NO')}
                    </p>
                  </div>
                  <p className="text-xs text-muted-foreground">Status {row.status}</p>
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto rounded-xl border border-border sm:block">
              <table className="min-w-full text-sm">
                <caption className="sr-only">Topp app-feil siste 30 dager</caption>
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-left">
                    <th scope="col" className="px-4 py-2.5 font-medium text-muted-foreground">
                      Sti
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-medium text-muted-foreground">
                      Status
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-2.5 text-right font-medium text-muted-foreground"
                    >
                      Antall
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {appErrors.map((row) => (
                    <tr
                      key={`${row.path}:${row.status}`}
                      className="border-b border-border last:border-0"
                    >
                      <td
                        className="max-w-[20rem] truncate px-4 py-2.5 font-mono text-xs text-foreground sm:text-sm"
                        title={row.path}
                      >
                        {row.path}
                      </td>
                      <td className="px-4 py-2.5 tabular-nums text-foreground">{row.status}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-foreground">
                        {row.count.toLocaleString('nb-NO')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
