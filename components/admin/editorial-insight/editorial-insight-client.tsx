'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Loader2, Search } from 'lucide-react';
import { PublicSiteLink } from '@/components/admin/public-site-link';
import { EditorialInsightQuickDraftButtons } from '@/components/admin/editorial-insight/editorial-insight-quick-draft-buttons';
import { EditorialInsightPeriodPicker } from '@/components/admin/editorial-insight/editorial-insight-period-picker';
import { EditorialInsightSourceBadge } from '@/components/admin/editorial-insight/editorial-insight-source-badge';
import {
  parseEditorialInsightPeriodDays,
  type EditorialInsightPeriodDays,
} from '@/lib/admin/editorial-insight/period';
import type {
  EditorialInsightFeedbackRow,
  EditorialInsightPayload,
  EditorialInsightSearchRow,
  EditorialInsightTopPageRow,
} from '@/lib/admin/editorial-insight/types';

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: EditorialInsightPayload };

export type EditorialInsightClientProps = {
  apiInsightPath?: string;
  apiQuickDraftPath?: string;
};

export function EditorialInsightClient({
  apiInsightPath = '/api/admin/editorial-insight',
  apiQuickDraftPath = '/api/admin/editorial-insight/quick-draft',
}: EditorialInsightClientProps = {}) {
  const [periodDays, setPeriodDays] = useState<EditorialInsightPeriodDays>(30);
  const [loadState, setLoadState] = useState<LoadState>({ status: 'loading' });

  const load = useCallback(async (period: EditorialInsightPeriodDays) => {
    setLoadState({ status: 'loading' });
    try {
      const res = await fetch(`${apiInsightPath}?period=${period}`);
      const json = (await res.json()) as EditorialInsightPayload & { error?: string };
      if (!res.ok) {
        setLoadState({
          status: 'error',
          message: typeof json.error === 'string' ? json.error : 'Kunne ikke laste innsikt.',
        });
        return;
      }
      setLoadState({
        status: 'ready',
        data: {
          ...json,
          periodDays: parseEditorialInsightPeriodDays(String(json.periodDays)),
        },
      });
    } catch {
      setLoadState({ status: 'error', message: 'Kunne ikke laste innsikt.' });
    }
  }, [apiInsightPath]);

  useEffect(() => {
    // Data fetch when period changes — intentional load state updates.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- server-backed admin insight reload
    void load(periodDays);
  }, [load, periodDays]);

  const data = loadState.status === 'ready' ? loadState.data : null;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <EditorialInsightPeriodPicker
          periodDays={periodDays}
          loading={loadState.status === 'loading'}
          onPeriodChange={(days) => setPeriodDays(days)}
        />
        {loadState.status === 'loading' ? (
          <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Henter data…
          </span>
        ) : null}
      </div>

      {loadState.status === 'error' ? (
        <p className="text-sm text-destructive" role="alert">
          {loadState.message}
        </p>
      ) : null}

      {data ? (
        <>
          {data.themes.length > 0 ? (
            <InsightSection
              title="Temaer og neste steg"
              description={
                data.themeGrouping === 'ai'
                  ? 'Relaterte signaler gruppert med lokal AI på klever (med deterministisk fallback).'
                  : 'Relaterte signaler gruppert deterministisk i TypeScript.'
              }
              badge={{ status: 'ready' }}
            >
              <ul className="grid gap-3 sm:grid-cols-2">
                {data.themes.map((theme) => (
                  <li
                    key={theme.id}
                    className="rounded-xl border border-border bg-card p-4 shadow-sm"
                  >
                    <p className="font-semibold text-foreground">{theme.title}</p>
                    {typeof theme.newsValueScore === 'number' ? (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Nyhetsverdi {theme.newsValueScore}/100
                        {theme.newsValueRationale ? ` · ${theme.newsValueRationale}` : ''}
                      </p>
                    ) : null}
                    <p className="mt-2 text-sm text-muted-foreground">{theme.suggestedAction}</p>
                    {theme.relatedKeywords.length > 0 ? (
                      <p className="mt-2 text-xs text-muted-foreground">
                        Nøkkelord: {theme.relatedKeywords.join(', ')}
                      </p>
                    ) : null}
                    <div className="mt-3">
                      <EditorialInsightQuickDraftButtons
                        periodDays={periodDays}
                        apiBase={apiQuickDraftPath}
                        source={{
                          kind: 'theme',
                          themeId: theme.id,
                          title: theme.title,
                          summary: theme.suggestedAction,
                        }}
                        compact
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </InsightSection>
          ) : null}

          {data.formbricksThemes.length > 0 ? (
            <InsightSection
              title="Formbricks — vanligste temaer"
              description="Anonyme fritekstsvar gruppert med lokal AI på klever (med deterministisk fallback)."
              badge={data.sources.formbricks}
            >
              <ul className="divide-y divide-border rounded-xl border border-border bg-card">
                {data.formbricksThemes.map((theme) => (
                  <li key={theme.id} className="flex flex-col gap-3 p-4">
                    <div>
                      <p className="font-medium text-foreground">{theme.title}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{theme.summary}</p>
                      {typeof theme.newsValueScore === 'number' ? (
                        <p className="mt-1 text-xs text-foreground">
                          Nyhetsverdi {theme.newsValueScore}/100 · {theme.newsValueRationale}
                        </p>
                      ) : null}
                    </div>
                    <EditorialInsightQuickDraftButtons
                      periodDays={periodDays}
                      apiBase={apiQuickDraftPath}
                      source={{
                        kind: 'formbricks_theme',
                        surveyId: `aggregert-innsikt-${theme.id}`,
                        surveyName: 'Besøksundersøkelser',
                        theme: {
                          title: theme.title,
                          summary: theme.summary,
                          exampleQuotes: [],
                        },
                      }}
                    />
                  </li>
                ))}
              </ul>
            </InsightSection>
          ) : null}

          <InsightSection
            title="Mest leste saker og sider"
            description="Kun konkrete innholdssider med ekte titler — lister og navigasjon er filtrert bort."
            badge={data.sources.topPages}
          >
            {data.topPages.length === 0 ? (
              <EmptyState text="Ingen sidevisninger i perioden." />
            ) : (
              <ul className="divide-y divide-border rounded-xl border border-border bg-card">
                {data.topPages.map((row) => (
                  <li
                    key={row.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="font-medium text-foreground">{row.label}</p>
                      <p className="text-sm text-muted-foreground">
                        <PublicSiteLink href={row.path} className="break-all hover:text-brand">
                          {row.path}
                        </PublicSiteLink>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {row.views.toLocaleString('nb-NO')} visninger · {row.sources.join(', ')}
                      </p>
                      {row.gap?.summary ? (
                        <p className="text-xs text-foreground">{row.gap.summary}</p>
                      ) : null}
                    </div>
                    {row.draftEligible ? (
                      <EditorialInsightQuickDraftButtons
                        periodDays={periodDays}
                        apiBase={apiQuickDraftPath}
                        source={{ kind: 'page', referenceId: row.id }}
                        page={row}
                      />
                    ) : (
                      <p className="text-xs text-muted-foreground sm:max-w-[10rem] sm:text-right">
                        Ingen utkast anbefales — dekning OK eller lav trafikk.
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </InsightSection>

          <InsightSection
            title="Populære søkeord og temaer"
            description="Fra analyseverktøy eller søkestier der det er tilgjengelig."
            badge={data.sources.search}
          >
            {data.searchKeywords.length === 0 ? (
              <EmptyState text="Ingen søkedata i perioden. Søkelogg er ikke aktivert i databasen ennå." />
            ) : (
              <ul className="divide-y divide-border rounded-xl border border-border bg-card">
                {data.searchKeywords.map((row) => (
                  <li
                    key={row.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-2">
                      <Search className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                      <div>
                        <p className="font-medium text-foreground">{row.keyword}</p>
                        <p className="text-xs text-muted-foreground">
                          {row.hits.toLocaleString('nb-NO')} treff · {row.source}
                        </p>
                        {row.gapSummary ? (
                          <p className="text-xs text-foreground">{row.gapSummary}</p>
                        ) : null}
                      </div>
                    </div>
                    {row.draftEligible ? (
                      <EditorialInsightQuickDraftButtons
                        periodDays={periodDays}
                        apiBase={apiQuickDraftPath}
                        source={{ kind: 'search', referenceId: row.id }}
                        search={row}
                        compact
                      />
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </InsightSection>

          {data.readerSignals.length > 0 ? (
            <InsightSection
              title="Anonymiserte lesersignaler"
              description="Korte, avidentifiserte temaer fra innspill og søk — aldri brukernavn eller rå nettdebatt."
              badge={{ status: 'ready' }}
            >
              <ul className="divide-y divide-border rounded-xl border border-border bg-card">
                {data.readerSignals.map((signal) => (
                  <li key={signal.id} className="p-4">
                    <p className="text-sm text-foreground">{signal.label}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {signal.source}
                      {signal.hits > 1 ? ` · ${signal.hits.toLocaleString('nb-NO')} treff` : ''}
                    </p>
                  </li>
                ))}
              </ul>
            </InsightSection>
          ) : null}

          <InsightSection
            title="Tilbakemeldinger og spørsmål"
            description="Nyeste fritekstsvar fra Formbricks på svar.heyklever.app."
            badge={data.sources.formbricks}
          >
            {data.feedback.length === 0 ? (
              <EmptyState text="Ingen tilbakemeldinger å vise akkurat nå." />
            ) : (
              <ul className="divide-y divide-border rounded-xl border border-border bg-card">
                {data.feedback.map((row) => (
                  <li
                    key={row.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-medium text-foreground">{row.surveyName}</p>
                      <p className="text-sm text-foreground">{row.excerpt}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(row.createdAt).toLocaleString('nb-NO')}
                        {row.actionLabel ? ` · ${row.actionLabel}` : ''}
                      </p>
                    </div>
                    <EditorialInsightQuickDraftButtons
                      periodDays={periodDays}
                      apiBase={apiQuickDraftPath}
                      source={{ kind: 'feedback', referenceId: row.id }}
                      feedback={row}
                      compact
                    />
                  </li>
                ))}
              </ul>
            )}
          </InsightSection>
        </>
      ) : null}

    </div>
  );
}

function InsightSection({
  title,
  description,
  badge,
  children,
}: {
  title: string;
  description: string;
  badge: EditorialInsightPayload['sources']['topPages'];
  children: ReactNode;
}) {
  const headingId = `innsikt-${title.toLocaleLowerCase('nb-NO').replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <section className="space-y-3" aria-labelledby={headingId}>
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id={headingId} className="text-xl font-bold text-foreground sm:text-2xl">
            {title}
          </h2>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <EditorialInsightSourceBadge state={badge} />
      </div>
      {children}
    </section>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <p className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground" role="status">
      {text}
    </p>
  );
}