'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Input } from '@/components/ui/input';
import {
  osloLocalDateTimeToUtcDate,
  utcIsoToOsloLocalInput,
} from '@/lib/format/oslo-datetime';
import {
  someCaseSuggestionDisplayTitle,
  type SomeCaseSuggestion,
} from '@/lib/admin/publishing-studio/case-suggestions';
import {
  expandStoredTrialPicksForDisplay,
  readableTitleForPublishJobCaseKey,
  type StoredTrialPickRow,
} from '@/lib/admin/publishing-studio/trial-picks-display';
import { SomePublishModal } from '@/components/admin/publishing-studio/some-publish-modal';
import { Button } from '@/components/ui/button';

type ScheduledJob = {
  id: string;
  caseKey: string;
  workflowStatus: string;
  scheduledAt: string | null;
};

type Props = {
  onSummaryChange?: (count: number) => void;
  /** Kun E2E/harness — hovedstudio bruker sak-innboks for publisering. */
  enableCasePublishList?: boolean;
};

export function PublishingCaseSuggestionsPanel({
  onSummaryChange,
  enableCasePublishList = false,
}: Props) {
  const [suggestions, setSuggestions] = useState<SomeCaseSuggestion[]>([]);
  const [jobs, setJobs] = useState<ScheduledJob[]>([]);
  const [modalSuggestion, setModalSuggestion] = useState<SomeCaseSuggestion | null>(null);
  const [message, setMessage] = useState('');
  const [trialPickRows, setTrialPickRows] = useState<StoredTrialPickRow[]>([]);

  const trialPickItems = useMemo(
    () => expandStoredTrialPicksForDisplay(trialPickRows, suggestions),
    [trialPickRows, suggestions],
  );

  useEffect(() => {
    onSummaryChange?.(suggestions.length + jobs.length + trialPickItems.length);
  }, [jobs.length, onSummaryChange, suggestions.length, trialPickItems.length]);

  const load = useCallback(async () => {
    const [sRes, jRes] = await Promise.all([
      fetch('/api/admin/publishing-studio/case-suggestions', { cache: 'no-store' }),
      fetch('/api/admin/publishing-studio/publish-jobs', { cache: 'no-store' }),
    ]);
    const sJson = (await sRes.json()) as { suggestions?: SomeCaseSuggestion[] };
    const jJson = (await jRes.json()) as { jobs?: ScheduledJob[] };
    setSuggestions(sJson.suggestions ?? []);
    setJobs(jJson.jobs ?? []);
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      const [sRes, jRes, tRes] = await Promise.all([
        fetch('/api/admin/publishing-studio/case-suggestions', { cache: 'no-store' }),
        fetch('/api/admin/publishing-studio/publish-jobs', { cache: 'no-store' }),
        fetch('/api/admin/publishing-studio/trial-picks', { cache: 'no-store' }),
      ]);
      if (!active) return;
      const sJson = (await sRes.json()) as { suggestions?: SomeCaseSuggestion[] };
      const jJson = (await jRes.json()) as { jobs?: ScheduledJob[] };
      const tJson = (await tRes.json()) as { picks?: StoredTrialPickRow[] };
      setSuggestions(sJson.suggestions ?? []);
      setJobs(jJson.jobs ?? []);
      setTrialPickRows(tJson.picks ?? []);
    })();
    return () => {
      active = false;
    };
  }, []);

  const refreshQuality = async () => {
    setMessage('');
    let offset = 0;
    let totalUpdated = 0;
    let total = 0;
    try {
      for (;;) {
        const res = await fetch(
          `/api/admin/publishing-studio/some-drafts/refresh-quality?limit=6&offset=${offset}`,
          { method: 'POST' },
        );
        const json = (await res.json()) as {
          updatedCount?: number;
          error?: string;
          total?: number;
          nextOffset?: number | null;
        };
        if (!res.ok) {
          setMessage(json.error ?? 'Kunne ikke oppdatere kvalitetssperrer.');
          return;
        }
        totalUpdated += json.updatedCount ?? 0;
        total = json.total ?? total;
        if (json.nextOffset == null) break;
        offset = json.nextOffset;
        setMessage(`Oppdaterer kvalitetssperrer … ${offset}/${total}`);
      }
      setMessage(`Oppdaterte kvalitetssperre på ${totalUpdated} av ${total || totalUpdated} utkast.`);
      await load();
    } catch {
      setMessage('Kunne ikke oppdatere kvalitetssperrer — nettverksfeil.');
    }
  };

  const cancelJob = async (jobId: string) => {
    await fetch(`/api/admin/publishing-studio/publish-jobs/${encodeURIComponent(jobId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'cancel' }),
    });
    await load();
  };

  const rescheduleJob = async (jobId: string, scheduleLocal: string) => {
    const scheduled_at = osloLocalDateTimeToUtcDate(scheduleLocal)?.toISOString();
    if (!scheduled_at) return;
    await fetch(`/api/admin/publishing-studio/publish-jobs/${encodeURIComponent(jobId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reschedule', scheduled_at }),
    });
    await load();
  };

  return (
    <div className="space-y-4" data-testid="publishing-case-suggestions">
      <details className="rounded-lg border border-border bg-muted/20">
        <summary className="flex min-h-11 cursor-pointer list-none items-center px-3 py-2 text-sm font-medium text-foreground [&::-webkit-details-marker]:hidden">
          Oppdater kvalitetssperrer
        </summary>
        <div className="space-y-2 border-t border-border px-3 pb-3 pt-2">
          <Button type="button" variant="outline" className="min-h-11" onClick={() => void refreshQuality()}>
            Kjør oppdatering
          </Button>
          {message ? (
            <p className="text-sm text-muted-foreground" role="status">
              {message}
            </p>
          ) : null}
        </div>
      </details>

      {enableCasePublishList ? (
        <section className="space-y-3" data-testid="publishing-case-publish-list">
          <h3 className="text-base font-semibold text-foreground">Publiser per sak</h3>
          <ul className="space-y-2">
            {suggestions.map((s) => (
              <li
                key={s.caseKey}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3"
              >
                <div>
                  <p className="font-medium text-foreground">{someCaseSuggestionDisplayTitle(s)}</p>
                  <p className="text-xs text-muted-foreground">
                    {s.threadPartsCount > 1 ? `${s.threadPartsCount} tråddeler · ` : ''}
                    {s.qualityOk ? 'Klar' : `Sperret: ${s.qualityReasons[0] ?? 'ukjent'}`}
                  </p>
                </div>
                <Button
                  type="button"
                  className="min-h-11"
                  onClick={() => setModalSuggestion(s)}
                  data-testid={`open-publish-modal-${s.caseKey}`}
                >
                  Publiser…
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <details
        className="rounded-lg border border-border bg-muted/20"
        data-testid="publishing-trial-picks"
      >
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-sm font-medium text-foreground [&::-webkit-details-marker]:hidden">
          Foreslått for autopublisering (prøve)
          {trialPickItems.length > 0 ? (
            <span className="text-xs font-normal text-muted-foreground">({trialPickItems.length})</span>
          ) : null}
        </summary>
        <div className="space-y-3 border-t border-border px-3 pb-3 pt-2">
        <p className="text-sm text-muted-foreground">
          Daglige utvalg fra redaksjonens prøveordning (autopublisering er av; kun synlighet for admin).
        </p>
        {trialPickItems.length === 0 ? (
          <p className="text-sm text-muted-foreground">Ingen prøveutvalg ennå.</p>
        ) : (
          <ul className="space-y-2 text-sm text-muted-foreground">
            {trialPickItems.map((item, index) => (
              <li
                key={`${item.pickDate}-${item.pickCaseKey ?? 'none'}-${index}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3"
                data-testid={`trial-pick-row-${item.pickDate}-${index}`}
              >
                <div>
                  <p className="font-medium text-foreground">
                    {item.title}
                    <span className="ml-2 font-normal text-muted-foreground">({item.pickDate})</span>
                  </p>
                  <p>
                    {item.channels.length > 0 ? `Kanaler: ${item.channels.join(', ')}. ` : ''}
                    {item.reasonText}
                    {item.selectedCountLabel ? ` · ${item.selectedCountLabel}` : ''}
                  </p>
                </div>
                {item.suggestion ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11"
                    onClick={() => setModalSuggestion(item.suggestion ?? null)}
                    data-testid={`trial-pick-open-${item.pickDate}-${index}`}
                  >
                    Åpne publisering
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        </div>
      </details>

      {jobs.length > 0 ? (
      <section className="space-y-3">
        <h3 className="text-base font-semibold text-foreground">Planlagte innlegg</h3>
          <ul className="space-y-2">
            {jobs.map((job) => (
              <li
                key={job.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 text-sm"
              >
                <span>
                  {readableTitleForPublishJobCaseKey(job.caseKey, suggestions)} — {job.workflowStatus}
                  {job.scheduledAt ? ` · ${job.scheduledAt}` : ''}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    type="datetime-local"
                    className="min-h-11 w-auto"
                    defaultValue={
                      job.scheduledAt ? utcIsoToOsloLocalInput(job.scheduledAt) : undefined
                    }
                    data-testid={`reschedule-input-${job.id}`}
                    onBlur={(e) => {
                      if (!e.target.value) return;
                      const nextUtc = osloLocalDateTimeToUtcDate(e.target.value)?.toISOString();
                      if (!nextUtc) return;
                      if (
                        job.scheduledAt &&
                        utcIsoToOsloLocalInput(job.scheduledAt) === e.target.value
                      ) {
                        return;
                      }
                      void rescheduleJob(job.id, e.target.value);
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11"
                    onClick={() => void cancelJob(job.id)}
                    data-testid={`cancel-publish-job-${job.id}`}
                  >
                    Avbryt
                  </Button>
                </div>
              </li>
            ))}
          </ul>
      </section>
      ) : null}

      <SomePublishModal
        open={modalSuggestion !== null}
        suggestion={modalSuggestion}
        onClose={() => setModalSuggestion(null)}
        onPublished={() => void load()}
      />
    </div>
  );
}