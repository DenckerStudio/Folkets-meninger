'use client';

import { formatDate } from '@/lib/format/date';
import type { AdminUnlighthouseSummaryResult } from '@/lib/admin/analytics/unlighthouse-summary.shared';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

function scoreLabel(value: number | null): string {
  return value === null ? '—' : `${value}`;
}

function formatGeneratedAt(raw: string | null): string | null {
  if (!raw) return null;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  return formatDate(date, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

type Props = {
  state:
    | { status: 'loading' }
    | { status: 'error' }
    | { status: 'ready'; data: AdminUnlighthouseSummaryResult };
};

export function AdminUnlighthouseScoreCards({ state }: Props) {
  if (state.status === 'loading') {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Laster Unlighthouse-resultater …
      </p>
    );
  }
  if (state.status === 'error') {
    return (
      <p className="text-sm text-destructive" role="alert">
        Kunne ikke laste Unlighthouse-resultater.
      </p>
    );
  }

  const data = state.data;
  if (data.status === 'not_configured') {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Unlighthouse er ikke konfigurert. Sett{' '}
        <code className="rounded bg-muted px-1 font-mono text-[11px]">UNLIGHTHOUSE_ADMIN_URL</code>{' '}
        og{' '}
        <code className="rounded bg-muted px-1 font-mono text-[11px]">
          UNLIGHTHOUSE_REPORT_JSON_URL
        </code>{' '}
        på serveren for å vise scorekort.
      </p>
    );
  }
  if (data.status === 'unavailable') {
    const openHref = data.browserAdminUrl;
    return (
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground" role="status">
          {data.message ?? 'Ingen Unlighthouse-rapport er tilgjengelig akkurat nå.'}
        </p>
        {openHref ? (
          <a
            href={openHref}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              'inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-sm font-medium text-foreground hover:bg-muted/50',
              VURDER_FOCUS_RING,
            )}
          >
            Åpne Unlighthouse
            <span aria-hidden="true"> ↗</span>
          </a>
        ) : null}
      </div>
    );
  }

  const generated = formatGeneratedAt(data.generatedAt);
  const cards = [
    { key: 'performance', label: 'Ytelse' },
    { key: 'accessibility', label: 'Tilgjengelighet' },
    { key: 'seo', label: 'SEO' },
    { key: 'bestPractices', label: 'Beste praksis' },
  ] as const;

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Unlighthouse</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {generated ? `Siste kjøring: ${generated}` : 'Siste kjøringstidspunkt er ukjent'}
          </p>
        </div>
        {data.browserAdminUrl ? (
          <a
            href={data.browserAdminUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              'inline-flex min-h-11 shrink-0 items-center rounded-lg border border-border px-4 text-sm font-medium text-foreground hover:bg-muted/50',
              VURDER_FOCUS_RING,
            )}
          >
            Full rapport
            <span aria-hidden="true"> ↗</span>
          </a>
        ) : null}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
        {cards.map((card) => (
          <article
            key={card.key}
            className="min-w-0 rounded-xl border border-border bg-card p-3 shadow-sm sm:p-4"
          >
            <p className="text-xs font-medium text-muted-foreground sm:text-sm">{card.label}</p>
            <p className="mt-2 text-xl font-semibold tabular-nums text-foreground sm:text-2xl">
              {scoreLabel(data.aggregate[card.key])}
            </p>
          </article>
        ))}
      </div>
      {data.pages.length > 0 ? (
        <>
          <ul className="divide-y divide-border rounded-xl border border-border md:hidden" data-testid="admin-unlighthouse-pages-cards">
            {data.pages.map((page) => (
              <li
                key={page.path}
                className={cn(
                  'space-y-1 px-3 py-3',
                  page.belowThreshold ? 'bg-destructive/5' : undefined,
                )}
              >
                <p className="font-mono text-xs text-foreground break-all">
                  {page.path}
                  {page.belowThreshold ? (
                    <span className="ml-2 font-sans text-xs font-medium text-destructive">
                      Lav score
                    </span>
                  ) : null}
                </p>
                <p className="text-sm text-muted-foreground">
                  Ytelse: <span className="tabular-nums text-foreground">{scoreLabel(page.scores.performance)}</span>
                  {' · '}
                  SEO: <span className="tabular-nums text-foreground">{scoreLabel(page.scores.seo)}</span>
                </p>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto rounded-xl border border-border md:block" data-testid="admin-unlighthouse-pages-table">
            <table className="min-w-full text-left text-sm">
              <caption className="sr-only">Unlighthouse per side</caption>
              <thead className="border-b border-border bg-muted/30 text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Side</th>
                  <th className="px-3 py-2 font-medium">Ytelse</th>
                  <th className="px-3 py-2 font-medium">SEO</th>
                </tr>
              </thead>
              <tbody>
                {data.pages.map((page) => (
                  <tr
                    key={page.path}
                    className={cn(
                      'border-b border-border/60 last:border-0',
                      page.belowThreshold ? 'bg-destructive/5' : undefined,
                    )}
                  >
                    <td className="max-w-[14rem] truncate px-3 py-2 font-mono text-xs lg:max-w-none">
                      {page.path}
                      {page.belowThreshold ? (
                        <span className="ml-2 font-sans text-xs font-medium text-destructive">
                          Lav
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 tabular-nums">{scoreLabel(page.scores.performance)}</td>
                    <td className="px-3 py-2 tabular-nums">{scoreLabel(page.scores.seo)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </div>
  );
}