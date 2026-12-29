'use client';

import Link from 'next/link';
import { useCallback, useState, useTransition } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import type { AdminPollThresholdCandidateRow } from '@/lib/admin/poll-threshold/service';
import type { PollThresholdCriterionResult } from '@/lib/polls/threshold/types';
import { resolvePollThresholdConfig } from '@/lib/polls/threshold/config';
import { cn } from '@/lib/utils';

const STATUS_LABEL: Record<PollThresholdCriterionResult['status'], string> = {
  met: 'Oppfylt',
  not_met: 'Ikke oppfylt',
  missing_data: 'Mangler data',
};

const STATUS_CLASS: Record<PollThresholdCriterionResult['status'], string> = {
  met: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200',
  not_met: 'bg-muted text-muted-foreground',
  missing_data: 'bg-amber-100 text-amber-950 dark:bg-amber-950/40 dark:text-amber-100',
};

function breadthProgress(criteria: PollThresholdCriterionResult[]): {
  label: string;
  detail: string;
} {
  const config = resolvePollThresholdConfig();
  const breadth = criteria.find((c) => c.id === 'breadth');
  const count =
    typeof breadth?.value === 'number' ? breadth.value : Number(breadth?.value ?? 0) || 0;
  const target = config.minDistinctSources;
  return {
    label: `${count} av ${target} kilder/tråder`,
    detail: `Antall kilder eller tråder siste ${config.breadthWindowDays} dager`,
  };
}

type DraftActionState = 'idle' | 'pending' | 'done' | 'error';

export type PollThresholdDraftApiVariant = 'admin' | 'e2e-modernization-4a';

function resolvePollDraftApiPath(id: string, variant: PollThresholdDraftApiVariant): string {
  if (variant === 'e2e-modernization-4a') {
    return `/api/e2e/modernization-4a/poll-draft?id=${encodeURIComponent(id)}`;
  }
  return `/api/admin/poll-threshold-candidates/${encodeURIComponent(id)}/poll-draft`;
}

function CandidateCard({
  row,
  pollDraftApiVariant,
}: {
  row: AdminPollThresholdCandidateRow;
  pollDraftApiVariant: PollThresholdDraftApiVariant;
}) {
  const [draftState, setDraftState] = useState<DraftActionState>('idle');
  const [draftMessage, setDraftMessage] = useState('');
  const [godkjenningHref, setGodkjenningHref] = useState<string | null>(
    row.pollGodkjenningHref,
  );
  const [pending, startTransition] = useTransition();
  const progress = breadthProgress(row.criteria);

  const startDraft = useCallback(() => {
    startTransition(async () => {
      setDraftState('pending');
      setDraftMessage('');
      try {
        const res = await fetch(resolvePollDraftApiPath(row.id, pollDraftApiVariant), {
          method: 'POST',
        });
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          message?: string;
          created?: boolean;
          adminUrl?: string;
          godkjenningUrl?: string;
        };
        if (!res.ok) {
          setDraftState('error');
          setDraftMessage(typeof data.error === 'string' ? data.error : 'Kunne ikke opprette utkast.');
          return;
        }
        setDraftState('done');
        if (typeof data.godkjenningUrl === 'string' && data.godkjenningUrl.trim()) {
          setGodkjenningHref(data.godkjenningUrl.trim());
        } else if (row.pollGodkjenningHref) {
          setGodkjenningHref(row.pollGodkjenningHref);
        }
        setDraftMessage(
          typeof data.message === 'string'
            ? data.message
            : data.created
              ? 'Avstemningsutkast opprettet.'
              : 'Utkastet fantes allerede.',
        );
      } catch {
        setDraftState('error');
        setDraftMessage('Kunne ikke opprette utkast.');
      }
    });
  }, [pollDraftApiVariant, row.id, row.pollGodkjenningHref]);

  return (
    <li
      className="rounded-xl border border-border bg-card p-4 shadow-sm"
      data-testid={`admin-poll-threshold-candidate-${row.id}`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <h3 className="text-base font-semibold text-foreground">
            {row.title ?? `Tema ${row.researchTopicId.slice(0, 8)}`}
          </h3>
          <p className="text-sm text-muted-foreground">
            {progress.label} · {progress.detail}
          </p>
          <p className="text-sm text-muted-foreground">
            Poeng {row.weightedScore}
            {row.issueId ? (
              <>
                {' '}
                · Sak <span className="font-mono tabular-nums">{row.issueId}</span>
              </>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={row.topicHref}
            className="inline-flex min-h-11 min-w-[44px] items-center justify-center rounded-lg border border-border px-4 text-sm font-medium text-foreground hover:bg-muted"
          >
            Åpne tema
          </Link>
          {godkjenningHref ? (
            <Link
              href={godkjenningHref}
              className="inline-flex min-h-11 min-w-[44px] items-center justify-center rounded-lg bg-brand px-4 text-sm font-medium text-brand-foreground hover:opacity-90"
            >
              Gå til godkjenning
            </Link>
          ) : (
            <button
              type="button"
              disabled={pending || draftState === 'pending'}
              onClick={startDraft}
              className="inline-flex min-h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-lg bg-brand px-4 text-sm font-medium text-brand-foreground hover:opacity-90 disabled:opacity-50"
              data-testid={`admin-poll-threshold-create-draft-${row.id}`}
            >
              {draftState === 'pending' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : draftState === 'done' ? (
                <CheckCircle2 className="h-4 w-4" aria-hidden />
              ) : null}
              Opprett avstemningsutkast
            </button>
          )}
        </div>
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

      <ul className="mt-4 space-y-2 border-t border-border pt-4">
        {row.criteria.map((criterion) => (
          <li
            key={criterion.id}
            className="flex flex-col gap-1 text-sm sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="font-medium text-foreground">{criterion.label}</span>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  'inline-flex min-h-7 items-center rounded-md px-2 text-xs font-medium',
                  STATUS_CLASS[criterion.status],
                )}
              >
                {STATUS_LABEL[criterion.status]}
              </span>
              <span className="text-muted-foreground">{criterion.detail}</span>
            </div>
          </li>
        ))}
      </ul>
    </li>
  );
}

export function AdminPollThresholdCandidatesPanel({
  candidates,
  pollDraftApiVariant = 'admin',
}: {
  candidates: AdminPollThresholdCandidateRow[];
  pollDraftApiVariant?: PollThresholdDraftApiVariant;
}) {
  if (candidates.length === 0) {
    return (
      <p className="text-sm text-muted-foreground" data-testid="admin-poll-threshold-empty">
        Ingen kandidater akkurat nå. Listen oppdateres når signalene er sterke nok.
      </p>
    );
  }

  return (
    <ul className="space-y-4" data-testid="admin-poll-threshold-candidate-list">
      {candidates.map((row) => (
        <CandidateCard key={row.id} row={row} pollDraftApiVariant={pollDraftApiVariant} />
      ))}
    </ul>
  );
}