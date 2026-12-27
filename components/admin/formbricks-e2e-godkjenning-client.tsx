'use client';

import { useCallback, useEffect, useState, useTransition } from 'react';
import type { EditorialReviewDetail } from '@/lib/admin/redaksjonspult/review-detail';
import type { EditorialQueueItem } from '@/lib/admin/redaksjonspult/types';
import { cn } from '@/lib/utils';
import { FormbricksPollDraftEditor } from '@/components/admin/formbricks-poll-draft-editor';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';

const API_BASE = '/api/e2e/formbricks';

export function FormbricksE2eGodkjenningClient() {
  const [items, setItems] = useState<EditorialQueueItem[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [detail, setDetail] = useState<EditorialReviewDetail | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [pending, startTransition] = useTransition();

  const loadQueue = useCallback(() => {
    startTransition(async () => {
      setError('');
      const res = await fetch(`${API_BASE}/queue?type=avstemningsutkast`);
      const json = (await res.json()) as { items?: EditorialQueueItem[]; error?: string };
      if (!res.ok) {
        setItems([]);
        setError(typeof json.error === 'string' ? json.error : 'Kunne ikke laste køen.');
        return;
      }
      setItems(json.items ?? []);
    });
  }, []);

  const loadDetail = useCallback((itemKey: string) => {
    startTransition(async () => {
      setError('');
      setDetail(null);
      const res = await fetch(`${API_BASE}/review?item=${encodeURIComponent(itemKey)}`);
      const json = (await res.json()) as { detail?: EditorialReviewDetail; error?: string };
      if (!res.ok) {
        setError(typeof json.error === 'string' ? json.error : 'Kunne ikke laste utkastet.');
        return;
      }
      setDetail(json.detail ?? null);
      setSelectedKey(itemKey);
    });
  }, []);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const runSuggestionAction = (suggestionId: string, action: 'approve' | 'dismiss') => {
    startTransition(async () => {
      setMessage('');
      setError('');
      const res = await fetch(`${API_BASE}/poll-suggestions`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: suggestionId, action }),
      });
      const json = (await res.json()) as { error?: string; pollId?: string };
      if (!res.ok) {
        setError(typeof json.error === 'string' ? json.error : 'Handlingen feilet.');
        return;
      }
      setMessage(action === 'approve' ? 'Godkjent som utkast.' : 'Avvist.');
      loadQueue();
      setDetail(null);
      setSelectedKey(null);
    });
  };

  const suggestion =
    detail?.kind === 'formbricksPollSuggestion' ? detail : null;

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4" lang="nb-NO">
      <header className="space-y-1">
        <h1 className="text-xl font-bold">Formbricks utkastkø (E2E)</h1>
        <p className="text-sm text-muted-foreground">
          Avstemningsforslag fra Formbricks vises under Avstemninger i godkjenning.
        </p>
      </header>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {message ? <p className="text-sm text-emerald-800">{message}</p> : null}

      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Ventende i køen</h2>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">Ingen avstemningsutkast i køen.</p>
        ) : (
          <ul className="space-y-2">
            {items.map((item) => (
              <li key={item.key}>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => loadDetail(item.key)}
                  className={cn(
                    'flex w-full min-h-11 flex-col items-start rounded-xl border border-border bg-card px-4 py-3 text-left hover:bg-muted/30',
                    selectedKey === item.key && 'ring-2 ring-brand',
                    VURDER_FOCUS_RING,
                  )}
                >
                  <span className="font-medium text-foreground">{item.title}</span>
                  <span className="text-xs text-muted-foreground">{item.statusLabel}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {suggestion ? (
        <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Undersøkelse: {suggestion.surveyName}</p>
          <FormbricksPollDraftEditor
            initial={{
              headline: suggestion.suggestedTitle,
              question: suggestion.suggestedQuestion,
              summary: suggestion.themeSummary,
            }}
            disabled={pending}
            onSave={async (values) => {
              const res = await fetch(`${API_BASE}/poll-suggestions`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  id: suggestion.suggestionId,
                  action: 'update',
                  fields: values,
                }),
              });
              const json = (await res.json()) as { error?: string };
              if (!res.ok) {
                return {
                  ok: false,
                  error: typeof json.error === 'string' ? json.error : 'Kunne ikke lagre.',
                };
              }
              if (selectedKey) {
                loadDetail(selectedKey);
              }
              return { ok: true };
            }}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => runSuggestionAction(suggestion.suggestionId, 'approve')}
              className={cn(
                'inline-flex min-h-11 items-center rounded-xl bg-brand px-4 text-sm font-medium text-brand-foreground',
                VURDER_FOCUS_RING,
              )}
            >
              Godkjenn som utkast
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => runSuggestionAction(suggestion.suggestionId, 'dismiss')}
              className={cn(
                'inline-flex min-h-11 items-center rounded-xl border border-border px-4 text-sm font-medium',
                VURDER_FOCUS_RING,
              )}
            >
              Avvis
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}