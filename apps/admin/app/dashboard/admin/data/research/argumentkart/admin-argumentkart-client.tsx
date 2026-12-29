'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useState, useTransition } from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Scale,
} from 'lucide-react';
import { AdminBackLink } from '@/admin-components/admin-app-shell';
import { EditorialInsightQuickDraftButtons } from '@/components/admin/editorial-insight/editorial-insight-quick-draft-buttons';
import { PublicSiteLink } from '@/components/admin/public-site-link';
import { PageHeader } from '@/components/page-header';
import { Select } from '@/components/ui/select';
import type {
  AdminResearchArgumentMapsView,
  ArgumentMapArgumentRow,
  ArgumentMapSourceLink,
  ArgumentMapWeeklySummary,
} from '@/lib/admin/research/argument-maps/types';
import { formatMediumDateTime } from '@/lib/format/date';
import {
  argumentSourceTypeLabel,
  resolveArgumentSourceHref,
} from '@/lib/research/argument-maps/source-href';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import type { ArgumentMapSuggestedIssue } from '@/lib/admin/research/argument-maps/types';
import { isExternalHref, routes } from '@/lib/routes';
import { stableArgumentkartThemeId } from '@/lib/admin/editorial-insight/stable-theme-id';
import {
  argumentSourceMatchesIssueId,
} from '@/lib/admin/research/argument-maps/issue-source-match';
import { cn } from '@/lib/utils';

const ARGUMENTKART_GUIDE = (
  <>
    <p>
      Argumentkart er en ukentlig samlet oversikt per tema: de vanligste argumentene for og mot, hvor
      mange kilder som ligger bak, og hva som har endret seg siden forrige uke (tall og piler).
    </p>
    <p>
      Data lagres i databasen når den automatiske forskningsjobben kjører (n8n), basert på
      høringssvar, Stortinget, RSS og kommentarer. Du velger tema og uke (mandag) i filteret under.
    </p>
    <p>
      Som admin bruker du siden til å se om et tema er modent nok til sak eller avstemning: les
      argumentene, åpne knyttet sak, og bruk foreslåtte saker nedenfor til å gå videre i{' '}
      <span className="whitespace-nowrap">sak-avstemninger</span> eller starte utkast til avstemning.
      Det finnes ingen egen «godkjenn»-knapp for forslag fra kartet — forslagene er veiledning fra
      jobben, ikke en egen kø.
    </p>
  </>
);

const NOT_READY_MESSAGE =
  'Argumentkart er ikke tilgjengelig i databasen ennå. Kontakt drift hvis dette vedvarer etter oppdatert database.';

function formatInt(n: number): string {
  return n.toLocaleString('nb-NO');
}

function argumentRowMatchesIssue(row: ArgumentMapArgumentRow, issueId: string): boolean {
  return row.sources.some((source) => argumentSourceMatchesIssueId(source, issueId));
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
  embeddedInShell?: boolean;
};

export default function AdminArgumentkartClient({ initialView, embeddedInShell = false }: Props) {
  const router = useRouter();
  const view = initialView;
  const [compareIds, setCompareIds] = useState<string[]>([]);

  function pushFilters(theme: string, weekStart: string) {
    const qs = new URLSearchParams({ tema: theme, uke: weekStart });
    router.push(`${routes.adminResearchArgumentkart}?${qs.toString()}`);
  }

  const map = view.map;
  const newThisWeek = map
    ? [...map.argumentsFor, ...map.argumentsAgainst].filter((row) => row.delta > 0)
    : [];

  const activeSuggested =
    map?.suggestedIssues.slice(0, 4) ?? [];

  const argumentkartThemeId = map ? stableArgumentkartThemeId(map.id) : '';
  const comparedIssues =
    map && compareIds.length >= 2
      ? map.suggestedIssues.filter((item) => compareIds.includes(item.issueId))
      : [];

  function toggleCompare(issueId: string) {
    setCompareIds((prev) => {
      if (prev.includes(issueId)) return prev.filter((id) => id !== issueId);
      if (prev.length >= 4) return prev;
      return [...prev, issueId];
    });
  }

  return (
    <div className="space-y-6">
      {!embeddedInShell ? <AdminBackLink /> : null}
      <div className="flex items-start gap-3">
        <Scale className="mt-1 h-6 w-6 shrink-0 text-brand" aria-hidden />
        <PageHeader
          as="h2"
          title={embeddedInShell ? 'Ukentlig kart' : 'Argumentkart'}
          description={
            embeddedInShell
              ? 'Velg tema og uke for å lese argumenter for og mot.'
              : 'Ukentlige oversikter over argumenter for og mot per tema, basert på kilder og kommentarer.'
          }
        />
      </div>

      {embeddedInShell ? (
        <details
          className="group rounded-xl border border-border bg-muted/30 text-sm leading-relaxed text-foreground"
          data-testid="argumentkart-guide-collapsible"
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 font-semibold text-foreground marker:content-none [&::-webkit-details-marker]:hidden">
            <span>Slik bruker du argumentkartet</span>
            <ChevronDown
              className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
              aria-hidden
            />
          </summary>
          <div className="space-y-3 border-t border-border px-4 pb-4 pt-3">{ARGUMENTKART_GUIDE}</div>
        </details>
      ) : (
        <div
          className="space-y-3 rounded-xl border border-border bg-muted/30 p-4 text-sm leading-relaxed text-foreground"
          role="note"
        >
          <p className="font-semibold text-foreground">Slik bruker du argumentkartet</p>
          {ARGUMENTKART_GUIDE}
        </div>
      )}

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
                          <PublicSiteLink
                            href={routes.sak(map.issueId)}
                            className="inline-flex min-h-11 items-center font-medium text-brand underline-offset-2 hover:underline"
                          >
                            Sak {map.issueId}
                            <ArrowRight className="ml-1 h-4 w-4" aria-hidden />
                          </PublicSiteLink>
                        </dd>
                      </div>
                    ) : null}
                  </dl>

                  {map.issueId ? (
                    <WeeklySummarySection
                      issueId={map.issueId}
                      summary={view.weeklySummary}
                      tableMissing={view.weeklySummaryTableMissing}
                    />
                  ) : null}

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

                  {newThisWeek.length > 0 ? (
                    <section className="space-y-3">
                      <h3 className="text-lg font-semibold text-foreground">Nytt denne uken</h3>
                      <ul className="space-y-2">
                        {newThisWeek.slice(0, 8).map((row) => (
                          <li
                            key={`${row.argument.slice(0, 40)}-${row.delta}`}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2"
                          >
                            <span className="text-sm text-foreground">{row.argument}</span>
                            <DeltaBadge delta={row.delta} />
                          </li>
                        ))}
                      </ul>
                    </section>
                  ) : null}

                  {activeSuggested.length >= 2 ? (
                    <section className="space-y-3">
                      <h3 className="text-lg font-semibold text-foreground">
                        Sammenlign aktive saker (2–4)
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        Velg opptil fire av de mest aktive forslagene for å sammenligne før du lager utkast.
                      </p>
                      <ul className="space-y-2">
                        {activeSuggested.map((item) => (
                          <li key={item.issueId} className="flex flex-wrap items-center gap-2">
                            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                              <input
                                type="checkbox"
                                checked={compareIds.includes(item.issueId)}
                                onChange={() => toggleCompare(item.issueId)}
                                className="h-4 w-4 rounded border-border"
                              />
                              Sak {item.issueId} — {item.reason}
                            </label>
                          </li>
                        ))}
                      </ul>
                      {compareIds.length >= 2 ? (
                        <div className="space-y-3 rounded-xl border border-dashed border-border bg-muted/20 p-4 text-sm text-foreground">
                          <p className="font-medium text-foreground">
                            Sammenligning ({compareIds.length} saker)
                          </p>
                          <div className="space-y-4">
                            {comparedIssues.map((item) => {
                              const forRows = map.argumentsFor
                                .filter((row) => argumentRowMatchesIssue(row, item.issueId))
                                .slice(0, 4);
                              const againstRows = map.argumentsAgainst
                                .filter((row) => argumentRowMatchesIssue(row, item.issueId))
                                .slice(0, 4);
                              return (
                                <div
                                  key={item.issueId}
                                  className="rounded-lg border border-border bg-card px-3 py-3"
                                >
                                  <p className="font-medium">Sak {item.issueId}</p>
                                  <p className="mt-1 text-xs text-muted-foreground">{item.reason}</p>
                                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                    <div>
                                      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                        For
                                      </p>
                                      {forRows.length > 0 ? (
                                        <ul className="space-y-1 text-xs">
                                          {forRows.map((row) => (
                                            <li key={`${item.issueId}-for-${row.argument}`}>
                                              {row.argument}
                                            </li>
                                          ))}
                                        </ul>
                                      ) : (
                                        <p className="text-xs text-muted-foreground">
                                          Ingen «for»-argumenter med eksakt sak-kilde i kartet.
                                        </p>
                                      )}
                                    </div>
                                    <div>
                                      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                        Mot
                                      </p>
                                      {againstRows.length > 0 ? (
                                        <ul className="space-y-1 text-xs">
                                          {againstRows.map((row) => (
                                            <li key={`${item.issueId}-mot-${row.argument}`}>
                                              {row.argument}
                                            </li>
                                          ))}
                                        </ul>
                                      ) : (
                                        <p className="text-xs text-muted-foreground">
                                          Ingen «mot»-argumenter med eksakt sak-kilde i kartet.
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                          <div className="mt-3">
                            <EditorialInsightQuickDraftButtons
                              periodDays={30}
                              source={{
                                kind: 'theme',
                                themeId: argumentkartThemeId,
                                title: `Argumentkart: ${map.theme}`,
                                summary: `Sammenligning av saker ${compareIds.join(', ')}.`,
                              }}
                            />
                          </div>
                        </div>
                      ) : null}
                    </section>
                  ) : null}

                  <section className="space-y-3 rounded-xl border border-border bg-card p-4">
                    <h3 className="text-lg font-semibold text-foreground">Utkast fra kartet</h3>
                    <p className="text-sm text-muted-foreground">
                      Blogg- og avstemningsutkast lagres kun som utkast i utkastkøen.
                    </p>
                    <EditorialInsightQuickDraftButtons
                      periodDays={30}
                      source={{
                        kind: 'theme',
                        themeId: argumentkartThemeId,
                        title: map.theme,
                        summary: `Argumentkart uke ${map.weekStart}.`,
                      }}
                    />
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
                          <SuggestedIssueRow key={`${item.issueId}-${item.reason.slice(0, 24)}`} item={item} />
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

type DraftActionState = 'idle' | 'pending' | 'done' | 'error';

function SuggestedIssueRow({ item }: { item: ArgumentMapSuggestedIssue }) {
  const [draftState, setDraftState] = useState<DraftActionState>('idle');
  const [draftMessage, setDraftMessage] = useState('');
  const [pending, startTransition] = useTransition();

  const startDraft = useCallback(() => {
    const confirmed = window.confirm(
      `Vil du starte generering av avstemningsutkast for sak ${item.issueId}? Utkastet dukker opp under godkjenning når jobben er ferdig.`,
    );
    if (!confirmed) return;

    startTransition(async () => {
      setDraftState('pending');
      setDraftMessage('');
      try {
        const res = await fetch('/api/admin/poll-drafts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ stortinget_issue_id: item.issueId }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          alreadyExists?: boolean;
        };
        if (!res.ok) {
          setDraftState('error');
          setDraftMessage(
            typeof data.error === 'string' ? data.error : 'Kunne ikke starte generering av utkast.',
          );
          return;
        }
        setDraftState('done');
        setDraftMessage(
          data.alreadyExists
            ? 'Det finnes allerede et utkast for denne saken. Sjekk godkjenning.'
            : 'Generering startet. Utkastet vises under godkjenning når det er klart.',
        );
      } catch {
        setDraftState('error');
        setDraftMessage('Kunne ikke starte generering av utkast.');
      }
    });
  }, [item.issueId]);

  return (
    <li className="rounded-xl border border-border bg-card p-4">
      <p className="text-sm text-foreground">{item.reason}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <PublicSiteLink
          href={routes.sak(item.issueId)}
          className={cn(
            'inline-flex min-h-11 items-center rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground hover:bg-muted/50',
            VURDER_FOCUS_RING,
          )}
        >
          Åpne sak {item.issueId}
        </PublicSiteLink>
        <Link
          href={routes.adminSakPoll(item.issueId)}
          className={cn(
            'inline-flex min-h-11 items-center rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground hover:bg-muted/50',
            VURDER_FOCUS_RING,
          )}
        >
          Sak-avstemning
        </Link>
        <button
          type="button"
          disabled={pending || draftState === 'pending'}
          onClick={startDraft}
          className={cn(
            'inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-brand px-3 py-2 text-sm font-medium text-brand-foreground hover:opacity-90 disabled:opacity-50',
            VURDER_FOCUS_RING,
          )}
        >
          {draftState === 'pending' ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : draftState === 'done' ? (
            <CheckCircle2 className="h-4 w-4" aria-hidden />
          ) : null}
          Generer avstemningsutkast
        </button>
      </div>
      {draftMessage ? (
        <p
          className={cn(
            'mt-2 text-sm',
            draftState === 'error' ? 'text-destructive' : 'text-muted-foreground',
          )}
          role="status"
        >
          {draftMessage}
        </p>
      ) : null}
    </li>
  );
}

function WeeklySummarySection({
  issueId,
  summary,
  tableMissing,
}: {
  issueId: string;
  summary: ArgumentMapWeeklySummary | null;
  tableMissing: boolean;
}) {
  if (tableMissing) {
    return (
      <section className="space-y-3">
        <h3 className="text-lg font-semibold text-foreground">Ukessammendrag for sak</h3>
        <p role="status" className="text-sm text-muted-foreground">
          Ukessammendrag er ikke tilgjengelig i databasen ennå.
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-3">
      <h3 className="text-lg font-semibold text-foreground">Ukessammendrag for sak {issueId}</h3>
      {!summary ? (
        <p role="status" className="text-sm text-muted-foreground">
          Ingen ukessammendrag er lagret for denne saken og uken ennå.
        </p>
      ) : (
        <article className="space-y-3 rounded-xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>
              Uke{' '}
              <span className="font-medium text-foreground tabular-nums">{summary.isoWeek}</span>
            </span>
            <span aria-hidden>·</span>
            <span>
              Generert{' '}
              {formatMediumDateTime(summary.generatedAt) || summary.generatedAt}
            </span>
            <span className="rounded-full border border-border bg-muted/50 px-2 py-0.5 font-medium text-foreground">
              Utkast
            </span>
          </div>
          <p className="text-sm leading-relaxed text-foreground whitespace-pre-wrap">
            {summary.summary}
          </p>
        </article>
      )}
    </section>
  );
}

function ArgumentSourceLinks({ sources }: { sources: ArgumentMapSourceLink[] }) {
  if (sources.length === 0) return null;
  return (
    <ul className="mt-2 space-y-1">
      {sources.map((source) => {
        const href = resolveArgumentSourceHref(source.sourceType, source.url);
        const external = isExternalHref(href);
        const label = argumentSourceTypeLabel(source.sourceType);
        const linkClass =
          'inline-flex min-h-11 max-w-full items-center text-sm font-medium text-brand underline-offset-2 hover:underline';
        return (
          <li key={`${source.sourceType}-${href}-${source.title.slice(0, 24)}`}>
            <span className="text-xs text-muted-foreground">{label}: </span>
            {external ? (
              <a href={href} className={linkClass} target="_blank" rel="noopener noreferrer">
                {source.title}
              </a>
            ) : (
              <PublicSiteLink href={href} className={linkClass}>
                {source.title}
              </PublicSiteLink>
            )}
          </li>
        );
      })}
    </ul>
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
              key={`${row.argument}-${row.innleggCount}`}
              className="flex items-start justify-between gap-3 rounded-xl border border-border bg-card p-4"
            >
              <div className="min-w-0 space-y-1">
                <p className="text-sm text-foreground">{row.argument}</p>
                <ArgumentSourceLinks sources={row.sources} />
                {row.sourceTypes && row.sourceTypes.length > 0 && row.sources.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Kildetyper: {row.sourceTypes.join(', ')}
                  </p>
                ) : null}
              </div>
              <div className="shrink-0 text-right">
                <p className="text-xs text-muted-foreground">Innlegg</p>
                <p className="text-lg font-semibold tabular-nums text-foreground">
                  {formatInt(row.innleggCount)}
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