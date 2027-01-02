'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { EyeOff, ThumbsDown, ThumbsUp } from 'lucide-react';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { ISSUE_STANCE_LABELS, type IssueStance } from '@/lib/stances/types';
import type { ValgomatPublicDeckItem } from '@/lib/valgomat/public-deck';
import {
  guestSessionToEngagedStances,
  markValgomatGuestSessionComplete,
  readValgomatGuestSessionFromStorage,
  upsertValgomatGuestAnswer,
  writeValgomatGuestSessionToStorage,
  type ValgomatGuestSession,
} from '@/lib/valgomat/guest-session';
import type { ValgomatPayload } from '@/lib/valgomat/types';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

type ValgomatGuestWizardProps = {
  onResults: (payload: ValgomatPayload) => void;
};

type DeckResponse = {
  ok?: boolean;
  items?: ValgomatPublicDeckItem[];
  error?: string;
};

export function ValgomatGuestWizard({ onResults }: ValgomatGuestWizardProps) {
  const [deck, setDeck] = useState<ValgomatPublicDeckItem[]>([]);
  const [deckError, setDeckError] = useState<string | null>(null);
  const [loadingDeck, setLoadingDeck] = useState(true);
  const [session, setSession] = useState<ValgomatGuestSession>(() =>
    typeof window === 'undefined'
      ? { version: 1, answers: {}, completed_at: null }
      : readValgomatGuestSessionFromStorage(window.sessionStorage),
  );
  const [index, setIndex] = useState(0);
  const [computing, setComputing] = useState(false);
  const [computeError, setComputeError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoadingDeck(true);
    fetch('/api/dashboard/valgomat', { credentials: 'same-origin', cache: 'no-store' })
      .then(async (res) => {
        const data = (await res.json()) as DeckResponse;
        if (cancelled) return;
        if (!res.ok || !Array.isArray(data.items)) {
          setDeckError(data.error ?? 'Kunne ikke laste Valgomat');
          setDeck([]);
          return;
        }
        setDeck(data.items);
        setDeckError(null);
      })
      .catch(() => {
        if (!cancelled) {
          setDeckError('Kunne ikke laste Valgomat');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDeck(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const engagedCount = useMemo(
    () => guestSessionToEngagedStances(session).length,
    [session],
  );

  const current = deck[index] ?? null;
  const progressLabel =
    deck.length > 0 ? `Sak ${Math.min(index + 1, deck.length)} av ${deck.length}` : null;

  const persistSession = useCallback((next: ValgomatGuestSession) => {
    setSession(next);
    writeValgomatGuestSessionToStorage(window.sessionStorage, next);
  }, []);

  const submitResults = useCallback(
    async (nextSession: ValgomatGuestSession) => {
      const stances = guestSessionToEngagedStances(nextSession);
      if (stances.length === 0) {
        setComputeError('Marker minst én sak som enig eller uenig før du ser resultatet.');
        return;
      }

      setComputing(true);
      setComputeError(null);
      try {
        const res = await fetch('/api/dashboard/valgomat', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            stances: stances.map((row) => ({
              stortinget_issue_id: row.stortinget_issue_id,
              stance: row.stance,
              title: row.title,
            })),
          }),
        });
        const data = (await res.json()) as ValgomatPayload & { error?: string };
        if (!res.ok) {
          setComputeError(data.error ?? 'Kunne ikke beregne partisamsvar');
          return;
        }
        const completed = markValgomatGuestSessionComplete(nextSession);
        persistSession(completed);
        onResults(data);
      } catch {
        setComputeError('Kunne ikke beregne partisamsvar');
      } finally {
        setComputing(false);
      }
    },
    [onResults, persistSession],
  );

  const pickStance = (stance: IssueStance) => {
    if (!current) return;
    const next = upsertValgomatGuestAnswer(session, {
      stortinget_issue_id: current.stortinget_issue_id,
      stance,
      title: current.title,
    });
    persistSession(next);

    const isLast = index >= deck.length - 1;
    if (isLast) {
      void submitResults(next);
      return;
    }
    setIndex((value) => value + 1);
  };

  const skipToResults = () => {
    void submitResults(session);
  };

  if (loadingDeck) {
    return (
      <p role="status" className="py-10 text-center text-sm text-muted-foreground">
        Laster Valgomat…
      </p>
    );
  }

  if (deckError) {
    return (
      <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center">
        <p className="text-sm text-destructive">{deckError}</p>
      </div>
    );
  }

  if (!current) {
    return (
      <p className="text-sm text-muted-foreground">
        Ingen saker til Valgomat akkurat nå. Prøv{' '}
        <Link href={routes.saker} className="font-medium text-brand hover:underline">
          Saker
        </Link>{' '}
        senere.
      </p>
    );
  }

  const currentAnswer = session.answers[current.stortinget_issue_id]?.stance;

  return (
    <div data-fm-political-ui="" className="rr-mask space-y-6">
      <div className="space-y-2">
        {progressLabel ? (
          <p className="text-sm font-medium text-muted-foreground">{progressLabel}</p>
        ) : null}
        <div
          className="h-2 w-full overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={deck.length}
          aria-valuenow={index + 1}
          aria-label="Fremdrift i Valgomat"
        >
          <div
            className="h-full bg-brand motion-safe:transition-all"
            style={{ width: `${Math.round(((index + 1) / deck.length) * 100)}%` }}
          />
        </div>
      </div>

      <SurfaceCard className="space-y-4 p-5 sm:p-6" padded={false}>
        <h2 className="text-lg font-semibold text-foreground">
          {current.title ?? `Sak ${current.stortinget_issue_id}`}
        </h2>
        {current.summary ? (
          <p className="text-sm leading-relaxed text-muted-foreground line-clamp-6">{current.summary}</p>
        ) : null}
        <p className="text-sm text-muted-foreground">
          Er du enig i retningen på denne saken?
        </p>

        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {(['enig', 'uenig', 'ikke_interessert'] as IssueStance[]).map((stance) => {
            const selected = currentAnswer === stance;
            const Icon =
              stance === 'enig' ? ThumbsUp : stance === 'uenig' ? ThumbsDown : EyeOff;
            return (
              <button
                key={stance}
                type="button"
                disabled={computing}
                aria-pressed={selected}
                onClick={() => pickStance(stance)}
                className={cn(
                  'flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl border px-2 py-3 text-xs font-semibold sm:text-sm',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2',
                  selected
                    ? 'border-brand bg-brand/10 text-brand'
                    : 'border-border bg-card text-foreground hover:bg-muted/50',
                )}
              >
                <Icon className="h-4 w-4" aria-hidden />
                {ISSUE_STANCE_LABELS[stance]}
              </button>
            );
          })}
        </div>
      </SurfaceCard>

      {computeError ? (
        <p role="alert" className="text-center text-sm text-destructive">
          {computeError}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          className="min-h-11 rounded-lg px-3 text-sm font-medium text-muted-foreground hover:text-foreground disabled:opacity-50"
          disabled={index === 0 || computing}
          onClick={() => setIndex((value) => Math.max(0, value - 1))}
        >
          Forrige
        </button>
        <button
          type="button"
          disabled={computing || engagedCount === 0}
          onClick={skipToResults}
          className={cn(
            'min-h-11 rounded-lg px-4 text-sm font-semibold text-brand',
            'hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2',
          )}
        >
          {computing ? 'Beregner…' : 'Se partisamsvar'}
        </button>
      </div>

      <p className="text-xs text-muted-foreground">
        Svarene lagres midlertidig i nettleseren din til du lukker fanen. Logg inn for å lagre permanent.
      </p>
    </div>
  );
}