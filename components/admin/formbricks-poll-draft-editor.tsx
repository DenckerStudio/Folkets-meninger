'use client';

import { useState, type FormEvent } from 'react';
import { cn } from '@/lib/utils';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';

export type FormbricksPollDraftEditorValues = {
  headline: string;
  question: string;
  summary: string;
};

type Props = {
  initial: FormbricksPollDraftEditorValues;
  saveLabel?: string;
  disabled?: boolean;
  onSave: (values: FormbricksPollDraftEditorValues) => Promise<{ ok: boolean; error?: string }>;
};

export function FormbricksPollDraftEditor({
  initial,
  saveLabel = 'Lagre endringer',
  disabled = false,
  onSave,
}: Props) {
  const [headline, setHeadline] = useState(initial.headline);
  const [question, setQuestion] = useState(initial.question);
  const [summary, setSummary] = useState(initial.summary);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError('');
    setMessage('');
    const result = await onSave({ headline, question, summary });
    setPending(false);
    if (!result.ok) {
      setError(result.error ?? 'Kunne ikke lagre.');
      return;
    }
    setMessage('Endringene er lagret. Avstemningen er fortsatt upublisert.');
  };

  return (
    <form className="space-y-4" onSubmit={(event) => void submit(event)}>
      <label className="block space-y-1 text-sm" htmlFor="formbricks-draft-headline">
        <span className="font-medium text-foreground">Tema-tittel</span>
        <input
          id="formbricks-draft-headline"
          type="text"
          value={headline}
          disabled={disabled || pending}
          onChange={(event) => setHeadline(event.target.value)}
          className="min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2"
        />
      </label>
      <div className="block space-y-1 text-sm">
        <label className="font-medium text-foreground" htmlFor="formbricks-draft-question">
          Avstemningsspørsmål
        </label>
        <p className="text-xs text-muted-foreground">
          Vises som selve avstemningen på stemmeseddelen.
        </p>
        <textarea
          id="formbricks-draft-question"
          value={question}
          disabled={disabled || pending}
          onChange={(event) => setQuestion(event.target.value)}
          rows={3}
          className="min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2"
        />
      </div>
      <label className="block space-y-1 text-sm" htmlFor="formbricks-draft-summary">
        <span className="font-medium text-foreground">Nøytralt sammendrag</span>
        <textarea
          id="formbricks-draft-summary"
          value={summary}
          disabled={disabled || pending}
          onChange={(event) => setSummary(event.target.value)}
          rows={5}
          className="min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2"
        />
      </label>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {message ? <p className="text-sm text-emerald-800 dark:text-emerald-200">{message}</p> : null}
      <button
        type="submit"
        disabled={disabled || pending}
        className={cn(
          'inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-medium hover:bg-muted/40 disabled:opacity-50',
          VURDER_FOCUS_RING,
        )}
      >
        {saveLabel}
      </button>
    </form>
  );
}