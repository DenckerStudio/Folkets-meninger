'use client';

import { useCallback, useEffect, useState, type ComponentType } from 'react';
import {
  ArrowLeft,
  FilePenLine,
  Loader2,
  Pause,
  Play,
  Sparkles,
  Square,
} from 'lucide-react';
import type {
  FormbricksFreeTextTheme,
  FormbricksPeriodDays,
  FormbricksSurveyResultsSummary,
  FormbricksSurveyRow,
  FormbricksThemePayload,
} from '@/components/admin/ops-tools/admin-formbricks-types';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

type Props = {
  survey: FormbricksSurveyRow;
  appUrl: string;
  apiBase: string;
  periodDays: FormbricksPeriodDays;
  onPeriodChange: (days: FormbricksPeriodDays) => void;
  onBack: () => void;
  onRefreshList: () => void;
};

const PERIOD_OPTIONS: Array<{ value: FormbricksPeriodDays; label: string }> = [
  { value: 7, label: '7 dager' },
  { value: 30, label: '30 dager' },
  { value: 90, label: '90 dager' },
  { value: null, label: 'Alle' },
];

export function AdminFormbricksSurveyDetail({
  survey,
  appUrl,
  apiBase,
  periodDays,
  onPeriodChange,
  onBack,
  onRefreshList,
}: Props) {
  const [loading, setLoading] = useState(true);
  const [results, setResults] = useState<FormbricksSurveyResultsSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [themes, setThemes] = useState<FormbricksThemePayload | null>(null);
  const [themesLoading, setThemesLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [draftBusy, setDraftBusy] = useState<string | null>(null);
  const [pollQuestion, setPollQuestion] = useState('');

  const periodQuery = periodDays === null ? 'all' : String(periodDays);

  const loadResults = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `${apiBase}/surveys/${encodeURIComponent(survey.id)}/results?period=${periodQuery}`,
      );
      const json = (await res.json()) as FormbricksSurveyResultsSummary & { error?: string };
      if (!res.ok) {
        setError(typeof json.error === 'string' ? json.error : 'Kunne ikke laste resultater');
        setResults(null);
        return;
      }
      setResults(json);
    } catch {
      setError('Kunne ikke laste resultater');
      setResults(null);
    } finally {
      setLoading(false);
    }
  }, [apiBase, periodQuery, survey.id]);

  useEffect(() => {
    void loadResults();
    const interval = window.setInterval(() => {
      void loadResults();
    }, 60_000);
    return () => window.clearInterval(interval);
  }, [loadResults]);

  const runSummarize = async () => {
    setThemesLoading(true);
    try {
      const res = await fetch(
        `${apiBase}/surveys/${encodeURIComponent(survey.id)}/summarize`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ periodDays: periodDays ?? 'all' }),
        },
      );
      const json = (await res.json()) as FormbricksThemePayload & { error?: string };
      if (!res.ok) {
        setError(typeof json.error === 'string' ? json.error : 'Kunne ikke oppsummere');
        return;
      }
      setThemes(json);
    } catch {
      setError('Kunne ikke oppsummere');
    } finally {
      setThemesLoading(false);
    }
  };

  const runStatusAction = async (action: 'start' | 'pause' | 'complete', label: string) => {
    const ok = window.confirm(`Bekreft: ${label}?`);
    if (!ok) return;
    setActionBusy(action);
    try {
      const res = await fetch(
        `${apiBase}/surveys/${encodeURIComponent(survey.id)}/status`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, confirmed: true }),
        },
      );
      const json = (await res.json()) as { error?: string; unsupported?: boolean };
      if (!res.ok) {
        const suffix =
          json.unsupported === true
            ? ` Denne Formbricks-installasjonen støtter ikke endring via API.`
            : '';
        setError(`${json.error ?? 'Handling feilet'}${suffix}`);
        return;
      }
      await loadResults();
      onRefreshList();
    } catch {
      setError('Handling feilet');
    } finally {
      setActionBusy(null);
    }
  };

  const createBlogDraft = async (theme: FormbricksFreeTextTheme) => {
    setDraftBusy(`blog:${theme.title}`);
    try {
      const res = await fetch('/api/admin/formbricks/drafts/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          surveyId: survey.id,
          surveyName: survey.name,
          theme,
        }),
      });
      const json = (await res.json()) as { error?: string; adminUrl?: string };
      if (!res.ok) {
        setError(json.error ?? 'Kunne ikke opprette bloggutkast');
        return;
      }
      if (json.adminUrl) {
        window.open(json.adminUrl, '_blank', 'noopener,noreferrer');
      }
    } catch {
      setError('Kunne ikke opprette bloggutkast');
    } finally {
      setDraftBusy(null);
    }
  };

  const createPollSuggestion = async (theme: FormbricksFreeTextTheme) => {
    const question = pollQuestion.trim() || `Skal Folkets Meninger ta opp: ${theme.title}?`;
    setDraftBusy(`poll:${theme.title}`);
    try {
      const res = await fetch('/api/admin/formbricks/drafts/poll-suggestion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          surveyId: survey.id,
          surveyName: survey.name,
          theme,
          suggestedQuestion: question,
          responseSampleCount: results?.totalResponses ?? 0,
        }),
      });
      const json = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setError(json.error ?? 'Kunne ikke lagre avstemningsutkast');
        return;
      }
      window.alert(json.message ?? 'Utkast lagret til godkjenning.');
    } catch {
      setError('Kunne ikke lagre avstemningsutkast');
    } finally {
      setDraftBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className={cn(
            'inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium',
            VURDER_FOCUS_RING,
          )}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Tilbake til liste
        </button>
        <a
          href={`${appUrl}/environments`}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            'inline-flex min-h-11 items-center rounded-lg border border-border px-3 text-sm text-muted-foreground hover:text-foreground',
            VURDER_FOCUS_RING,
          )}
        >
          Åpne i Formbricks
        </a>
      </div>

      <header className="space-y-1">
        <h3 className="text-lg font-semibold text-foreground">{survey.name}</h3>
        <p className="text-sm text-muted-foreground">
          Status: {results?.statusLabel ?? survey.statusLabel}
          {results?.fetchedAt
            ? ` · Oppdatert ${new Date(results.fetchedAt).toLocaleString('nb-NO')}`
            : ''}
        </p>
      </header>

      <div className="flex flex-wrap gap-2">
        {PERIOD_OPTIONS.map((opt) => (
          <button
            key={opt.label}
            type="button"
            onClick={() => onPeriodChange(opt.value)}
            className={cn(
              'inline-flex min-h-11 items-center rounded-lg border px-3 text-sm font-medium',
              VURDER_FOCUS_RING,
              periodDays === opt.value
                ? 'border-brand bg-brand/10 text-brand'
                : 'border-border bg-card text-foreground',
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <StatusButton
          label="Start"
          icon={Play}
          busy={actionBusy === 'start'}
          onClick={() =>
            void runStatusAction('start', 'Start undersøkelsen slik at den kan samle inn svar')
          }
        />
        <StatusButton
          label="Pause"
          icon={Pause}
          busy={actionBusy === 'pause'}
          onClick={() => void runStatusAction('pause', 'Pause undersøkelsen')}
        />
        <StatusButton
          label="Avslutt"
          icon={Square}
          busy={actionBusy === 'complete'}
          onClick={() => void runStatusAction('complete', 'Avslutt undersøkelsen permanent')}
        />
      </div>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Henter svar …
        </p>
      ) : null}

      {results ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard label="Svar i perioden" value={results.totalResponses} />
            <StatCard label="Fullførte" value={results.completedResponses} />
            <StatCard label="Påbegynte" value={results.partialResponses} />
          </div>

          <section className="space-y-3">
            <h4 className="text-sm font-semibold text-foreground">Fordeling per spørsmål</h4>
            <ul className="space-y-4">
              {results.questionAggregates.map((agg) => (
                <li key={agg.questionId} className="rounded-xl border border-border bg-card p-4">
                  <p className="font-medium text-foreground">{agg.headline}</p>
                  <p className="text-xs text-muted-foreground">
                    {agg.totalAnswers} svar · {agg.skipped} hoppet over
                  </p>
                  {agg.type === 'choice' ? (
                    <ul className="mt-3 space-y-2">
                      {agg.distribution.map((row) => (
                        <li key={row.choiceId}>
                          <div className="flex justify-between text-sm">
                            <span>{row.label}</span>
                            <span className="tabular-nums text-muted-foreground">
                              {row.count} ({row.percentage}%)
                            </span>
                          </div>
                          <div className="mt-1 h-2 rounded-full bg-muted">
                            <div
                              className="h-2 rounded-full bg-brand"
                              style={{ width: `${Math.min(100, row.percentage)}%` }}
                            />
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {agg.type === 'openText' && agg.sampleAnswers.length > 0 ? (
                    <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-foreground">
                      {agg.sampleAnswers.map((answer) => (
                        <li key={answer.slice(0, 40)}>{answer}</li>
                      ))}
                    </ul>
                  ) : null}
                  {agg.type === 'numeric' ? (
                    <p className="mt-2 text-sm text-foreground">
                      Snitt: {agg.average ?? '—'} (min {agg.min ?? '—'}, maks {agg.max ?? '—'})
                    </p>
                  ) : null}
                  {agg.type === 'unsupported' ? (
                    <p className="mt-2 text-sm text-muted-foreground">{agg.note}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-3 rounded-xl border border-border bg-muted/20 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-foreground">Temaer i fritekst</h4>
                <p className="text-xs text-muted-foreground">
                  Oppsummeres med lokal AI på klever når den er tilgjengelig — ellers deterministisk
                  gruppering.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void runSummarize()}
                disabled={themesLoading || results.freeTextAnswers.length === 0}
                className={cn(
                  'inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium',
                  VURDER_FOCUS_RING,
                )}
              >
                {themesLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <Sparkles className="h-4 w-4 text-brand" aria-hidden />
                )}
                Oppsummer temaer
              </button>
            </div>

            <label className="block text-sm">
              <span className="text-muted-foreground">Forslag til avstemningstekst (valgfritt)</span>
              <input
                type="text"
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm"
                placeholder="F.eks. Bør vi lage en avstemning om …?"
              />
            </label>

            {themes && themes.themes.length === 0 ? (
              <p className="text-sm text-muted-foreground">Ingen fritekst å gruppere i perioden.</p>
            ) : null}

            {themes ? (
              <ul className="space-y-3">
                {themes.themes.map((theme) => (
                  <li key={theme.title} className="rounded-lg border border-border bg-card p-4">
                    <p className="font-medium text-foreground">{theme.title}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{theme.summary}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <DraftAction
                        label="Bloggutkast"
                        busy={draftBusy === `blog:${theme.title}`}
                        onClick={() => void createBlogDraft(theme)}
                      />
                      <DraftAction
                        label="Avstemningsutkast"
                        busy={draftBusy === `poll:${theme.title}`}
                        onClick={() => void createPollSuggestion(theme)}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        </>
      ) : null}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-2xl font-semibold tabular-nums text-foreground">
        {value.toLocaleString('nb-NO')}
      </p>
    </div>
  );
}

function StatusButton({
  label,
  icon: Icon,
  busy,
  onClick,
}: {
  label: string;
  icon: ComponentType<{ className?: string }>;
  busy: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className={cn(
        'inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium',
        VURDER_FOCUS_RING,
      )}
    >
      {busy ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      ) : (
        <Icon className="h-4 w-4" aria-hidden />
      )}
      {label}
    </button>
  );
}

function DraftAction({
  label,
  busy,
  onClick,
}: {
  label: string;
  busy: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className={cn(
        'inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium',
        VURDER_FOCUS_RING,
      )}
    >
      {busy ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      ) : (
        <FilePenLine className="h-4 w-4 text-brand" aria-hidden />
      )}
      {label}
    </button>
  );
}