'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { FilePenLine, Loader2, Search } from 'lucide-react';
import { PublicSiteLink } from '@/components/admin/public-site-link';
import { EditorialInsightDraftDialog } from '@/components/admin/editorial-insight/editorial-insight-draft-dialog';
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
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: EditorialInsightPayload };

type DraftTarget =
  | { kind: 'page'; item: EditorialInsightTopPageRow }
  | { kind: 'search'; item: EditorialInsightSearchRow }
  | { kind: 'feedback'; item: EditorialInsightFeedbackRow };

function DraftButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground hover:bg-muted',
        VURDER_FOCUS_RING,
      )}
    >
      <FilePenLine className="h-4 w-4 text-brand" aria-hidden />
      Lag utkast
    </button>
  );
}

export function EditorialInsightClient() {
  const [periodDays, setPeriodDays] = useState<EditorialInsightPeriodDays>(30);
  const [loadState, setLoadState] = useState<LoadState>({ status: 'loading' });
  const [draftOpen, setDraftOpen] = useState(false);
  const [draftTarget, setDraftTarget] = useState<DraftTarget | null>(null);

  const load = useCallback(async (period: EditorialInsightPeriodDays) => {
    setLoadState({ status: 'loading' });
    try {
      const res = await fetch(`/api/admin/editorial-insight?period=${period}`);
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
  }, []);

  useEffect(() => {
    // Data fetch when period changes — intentional load state updates.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- server-backed admin insight reload
    void load(periodDays);
  }, [load, periodDays]);

  const openDraft = (target: DraftTarget) => {
    setDraftTarget(target);
    setDraftOpen(true);
  };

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
          <InsightSection
            title="Mest leste saker og sider"
            description="Aggregerer anonym trafikk fra Rybbit, Umami og førsteparts statistikk."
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
                    </div>
                    <DraftButton onClick={() => openDraft({ kind: 'page', item: row })} />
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
                      </div>
                    </div>
                    <DraftButton onClick={() => openDraft({ kind: 'search', item: row })} />
                  </li>
                ))}
              </ul>
            )}
          </InsightSection>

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
                    <DraftButton onClick={() => openDraft({ kind: 'feedback', item: row })} />
                  </li>
                ))}
              </ul>
            )}
          </InsightSection>
        </>
      ) : null}

      <EditorialInsightDraftDialog
        open={draftOpen}
        onClose={() => setDraftOpen(false)}
        target={draftTarget}
        periodDays={periodDays}
      />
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