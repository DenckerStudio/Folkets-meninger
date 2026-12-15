'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowDownRight, ArrowRight, ArrowUpRight, Scale } from 'lucide-react';
import { AdminBackLink } from '@/admin-components/admin-app-shell';
import { PageHeader } from '@/components/page-header';
import { Select } from '@/components/ui/select';
import type {
  AdminResearchArgumentMapsView,
  ArgumentMapArgumentRow,
} from '@/lib/admin/research/argument-maps/types';
import { formatMediumDateTime } from '@/lib/format/date';
import { routes } from '@/lib/routes';

const NOT_READY_MESSAGE =
  'Argumentkart er ikke tilgjengelig i databasen ennå. Kontakt drift hvis dette vedvarer etter oppdatert database.';

function formatInt(n: number): string {
  return n.toLocaleString('nb-NO');
}

function formatWeekLabel(isoDate: string): string {
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  return `${d}.${m}.${y}`;
}

function DeltaBadge({ delta }: { delta: number }) {
  if (delta > 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-sm font-medium text-emerald-700 dark:text-emerald-400">
        <ArrowUpRight className="h-4 w-4" aria-hidden />
        <span className="tabular-nums">+{formatInt(delta)}</span>
      </span>
    );
  }
  if (delta < 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-sm font-medium text-red-700 dark:text-red-400">
        <ArrowDownRight className="h-4 w-4" aria-hidden />
        <span className="tabular-nums">{formatInt(delta)}</span>
      </span>
    );
  }
  return <span className="text-sm tabular-nums text-muted-foreground">0</span>;
}

type Props = {
  initialView: AdminResearchArgumentMapsView;
};

export default function AdminArgumentkartClient({ initialView }: Props) {
  const router = useRouter();
  const view = initialView;

  function pushFilters(theme: string, weekStart: string) {
    const qs = new URLSearchParams({ tema: theme, uke: weekStart });
    router.push(`${routes.adminResearchArgumentkart}?${qs.toString()}`);
  }

  const map = view.map;

  return (
    <div className="space-y-6">
      <AdminBackLink />
      <div className="flex items-start gap-3">
        <Scale className="mt-1 h-6 w-6 shrink-0 text-brand" aria-hidden />
        <PageHeader
          as="h2"
          title="Argumentkart"
          description="Ukentlige oversikter over argumenter for og mot per tema, basert på kilder og kommentarer."
        />
      </div>

      {!view.ready || view.tableMissing ? (
        <p
          role="status"
          className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-foreground"
        >
          {NOT_READY_MESSAGE}
        </p>
      ) : (
        <>
          {view.themes.length === 0 ? (
            <p
              role="status"
              className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-foreground"
            >
              Det finnes ingen argumentkart ennå. Når ukentlig kjøring har lagret data, vises de her.
            </p>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 max-w-2xl">
                <div className="space-y-2">
                  <label htmlFor="argumentkart-tema" className="text-sm font-medium text-foreground">
                    Tema
                  </label>
                  <Select
                    id="argumentkart-tema"
                    value={view.selectedTheme ?? ''}
                    onChange={(event) => {
                      const value = event.target.value;
                      if (!value) return;
                      router.push(
                        `${routes.adminResearchArgumentkart}?tema=${encodeURIComponent(value)}`,
                      );
                    }}
                  >
                    {view.themes.map((theme) => (
                      <option key={theme} value={theme}>
                        {theme}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-2">
                  <label htmlFor="argumentkart-uke" className="text-sm font-medium text-foreground">
                    Uke (mandag)
                  </label>
                  <Select
                    id="argumentkart-uke"
                    value={view.selectedWeekStart ?? ''}
                    disabled={!view.selectedTheme || view.weekOptions.length === 0}
                    onChange={(event) => {
                      const value = event.target.value;
                      if (view.selectedTheme && value) pushFilters(view.selectedTheme, value);
                    }}
                  >
                    {view.weekOptions.map((week) => (
                      <option key={week} value={week}>
                        {formatWeekLabel(week)}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              {!map ? (
                <p role="status" className="text-sm text-muted-foreground">
                  Ingen data for valgt tema og uke.
                </p>
              ) : (
                <div className="space-y-8">
                  <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-xl border border-border bg-card p-4">
                      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Oppdatert
                      </dt>
                      <dd className="mt-1 text-sm text-foreground">
                        {map.updatedAt ? formatMediumDateTime(map.updatedAt) || '—' : '—'}
                      </dd>
                    </div>
                    {map.issueId ? (
                      <div className="rounded-xl border border-border bg-card p-4 sm:col-span-2">
                        <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          Knyttet sak
                        </dt>
                        <dd className="mt-1 text-sm">
                          <Link
                            href={routes.sak(map.issueId)}
                            className="inline-flex min-h-11 items-center font-medium text-brand underline-offset-2 hover:underline"
                          >
                            Sak {map.issueId}
                            <ArrowRight className="ml-1 h-4 w-4" aria-hidden />
                          </Link>
                        </dd>
                      </div>
                    ) : null}
                  </dl>

                  <section className="space-y-3">
                    <h3 className="text-lg font-semibold text-foreground">Kildefordeling</h3>
                    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {(
                        [
                          ['Høringssvar', map.sourceCounts.horingssvar],
                          ['Stortinget', map.sourceCounts.stortinget],
                          ['RSS', map.sourceCounts.rss],
                          ['Kommentarer', map.sourceCounts.kommentarer],
                        ] as const
                      ).map(([label, count]) => (
                        <div key={label} className="rounded-xl border border-border bg-card p-4 text-center">
                          <dt className="text-xs text-muted-foreground">{label}</dt>
                          <dd className="mt-1 text-xl font-semibold tabular-nums text-foreground">
                            {formatInt(count)}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </section>

                  <div className="grid gap-6 lg:grid-cols-2">
                    <ArgumentColumn title="Argumenter for" rows={map.argumentsFor} />
                    <ArgumentColumn title="Argumenter mot" rows={map.argumentsAgainst} />
                  </div>

                  <section className="space-y-3">
                    <h3 className="text-lg font-semibold text-foreground">Foreslåtte saker</h3>
                    {map.suggestedIssues.length === 0 ? (
                      <p className="text-sm text-muted-foreground" role="status">
                        Ingen forslag denne uken.
                      </p>
                    ) : (
                      <ul className="space-y-3">
                        {map.suggestedIssues.map((item) => (
                          <li
                            key={`${item.issueId}-${item.reason.slice(0, 24)}`}
                            className="rounded-xl border border-border bg-card p-4"
                          >
                            <p className="text-sm text-foreground">{item.reason}</p>
                            <Link
                              href={routes.sak(item.issueId)}
                              className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-brand underline-offset-2 hover:underline"
                            >
                              Sak {item.issueId}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  <section className="space-y-3">
                    <h3 className="text-lg font-semibold text-foreground">Foreslåtte spørsmål</h3>
                    {map.suggestedQuestions.length === 0 ? (
                      <p className="text-sm text-muted-foreground" role="status">
                        Ingen spørsmål foreslått denne uken.
                      </p>
                    ) : (
                      <ul className="space-y-3">
                        {map.suggestedQuestions.map((item) => (
                          <li
                            key={`${item.question.slice(0, 32)}-${item.reason.slice(0, 16)}`}
                            className="rounded-xl border border-border bg-card p-4"
                          >
                            <p className="font-medium text-foreground">{item.question}</p>
                            <p className="mt-2 text-sm text-muted-foreground">{item.reason}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

function ArgumentColumn({ title, rows }: { title: string; rows: ArgumentMapArgumentRow[] }) {
  return (
    <section className="space-y-3">
      <h3 className="text-lg font-semibold text-foreground">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground" role="status">
          Ingen registrerte argumenter.
        </p>
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => (
            <li
              key={`${row.argument}-${row.count}`}
              className="flex items-start justify-between gap-3 rounded-xl border border-border bg-card p-4"
            >
              <div className="min-w-0 space-y-1">
                <p className="text-sm text-foreground">{row.argument}</p>
                {row.sourceTypes && row.sourceTypes.length > 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Kildetyper: {row.sourceTypes.join(', ')}
                  </p>
                ) : null}
              </div>
              <div className="shrink-0 text-right">
                <p className="text-lg font-semibold tabular-nums text-foreground">
                  {formatInt(row.count)}
                </p>
                <DeltaBadge delta={row.delta} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}