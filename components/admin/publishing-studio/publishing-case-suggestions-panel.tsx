'use client';

import { useCallback, useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';
import {
  osloLocalDateTimeToUtcDate,
  utcIsoToOsloLocalInput,
} from '@/lib/format/oslo-datetime';
import {
  someCaseSuggestionDisplayTitle,
  type SomeCaseSuggestion,
} from '@/lib/admin/publishing-studio/case-suggestions';
import { SomePublishModal } from '@/components/admin/publishing-studio/some-publish-modal';
import { Button } from '@/components/ui/button';

type ScheduledJob = {
  id: string;
  caseKey: string;
  workflowStatus: string;
  scheduledAt: string | null;
};

export function PublishingCaseSuggestionsPanel() {
  const [suggestions, setSuggestions] = useState<SomeCaseSuggestion[]>([]);
  const [jobs, setJobs] = useState<ScheduledJob[]>([]);
  const [modalSuggestion, setModalSuggestion] = useState<SomeCaseSuggestion | null>(null);
  const [message, setMessage] = useState('');
  const [trialPicks, setTrialPicks] = useState<
    Array<{
      pick_date: string;
      reason: string;
      case_key: string | null;
      channels?: string[] | null;
      score?: number | null;
    }>
  >([]);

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
      const tJson = (await tRes.json()) as {
        picks?: Array<{
          pick_date: string;
          reason: string;
          case_key: string | null;
          channels?: string[] | null;
          score?: number | null;
        }>;
      };
      setSuggestions(sJson.suggestions ?? []);
      setJobs(jJson.jobs ?? []);
      setTrialPicks(tJson.picks ?? []);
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
    <div className="space-y-6" data-testid="publishing-case-suggestions">
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" className="min-h-11" onClick={() => void refreshQuality()}>
          Oppdater kvalitetssperrer på utkast
        </Button>
      </div>
      {message ? (
        <p className="text-sm text-muted-foreground" role="status">
          {message}
        </p>
      ) : null}

      <section className="space-y-3">
        <h3 className="text-base font-semibold text-foreground">Ett forslag per sak</h3>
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
                  {s.qualityOk ? 'Klar etter sperrer' : `Sperret: ${s.qualityReasons[0] ?? 'ukjent'}`}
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

      <section className="space-y-3" data-testid="publishing-trial-picks">
        <h3 className="text-base font-semibold text-foreground">Foreslått for autopublisering (prøve)</h3>
        <p className="text-sm text-muted-foreground">
          Daglige utvalg fra <code className="text-xs">publishing_some_trial_picks</code> (autopublisering
          er av; kun synlighet for admin).
        </p>
        {trialPicks.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Ingen prøveutvalg ennå. n8n kan kjøre daglig utvelgelse mot{' '}
            <code className="text-xs">/api/ops/publishing-studio/trial-selection</code>.
          </p>
        ) : (
          <ul className="space-y-2 text-sm text-muted-foreground">
            {trialPicks.map((pick, index) => {
              const caseKey = pick.case_key?.trim() ?? '';
              const matched = caseKey
                ? suggestions.find((s) => s.caseKey === caseKey)
                : undefined;
              const title = matched
                ? someCaseSuggestionDisplayTitle(matched)
                : caseKey && !caseKey.startsWith('draft:')
                  ? caseKey.replace(/^sak:/, 'Stortingssak ')
                  : 'SoMe-utkast uten tittel';
              return (
                <li
                  key={`${pick.pick_date}-${caseKey}-${index}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3"
                  data-testid={`trial-pick-row-${pick.pick_date}`}
                >
                  <div>
                    <p className="font-medium text-foreground">
                      {title}
                      <span className="ml-2 font-normal text-muted-foreground">({pick.pick_date})</span>
                    </p>
                    <p>
                      {pick.channels?.length ? `Kanaler: ${pick.channels.join(', ')}. ` : ''}
                      {pick.reason || 'Ingen begrunnelse logget.'}
                      {pick.score != null ? ` (score: ${pick.score})` : ''}
                    </p>
                  </div>
                  {matched ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11"
                      onClick={() => setModalSuggestion(matched)}
                    >
                      Åpne publisering
                    </Button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h3 className="text-base font-semibold text-foreground">Planlagte innlegg</h3>
        {jobs.length === 0 ? (
          <p className="text-sm text-muted-foreground">Ingen aktive jobber.</p>
        ) : (
          <ul className="space-y-2">
            {jobs.map((job) => (
              <li
                key={job.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 text-sm"
              >
                <span>
                  {job.caseKey} — {job.workflowStatus}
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
        )}
      </section>

      <SomePublishModal
        open={modalSuggestion !== null}
        suggestion={modalSuggestion}
        onClose={() => setModalSuggestion(null)}
        onPublished={() => void load()}
      />
    </div>
  );
}