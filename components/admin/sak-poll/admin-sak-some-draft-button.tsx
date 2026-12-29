'use client';

import { useCallback, useState, useTransition } from 'react';
import Link from 'next/link';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

type ActionState = 'idle' | 'pending' | 'done' | 'error';

export function AdminSakSomeDraftButton({
  sakId,
  sakTitle,
}: {
  sakId: string;
  sakTitle: string;
}) {
  const [state, setState] = useState<ActionState>('idle');
  const [message, setMessage] = useState('');
  const [adminUrl, setAdminUrl] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const createDraft = useCallback(() => {
    startTransition(async () => {
      setState('pending');
      setMessage('');
      setAdminUrl(null);
      try {
        const res = await fetch('/api/admin/sak-some-draft', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ issueId: sakId, title: sakTitle }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          message?: string;
          adminUrl?: string;
        };
        if (!res.ok) {
          setState('error');
          setMessage(typeof data.error === 'string' ? data.error : 'Kunne ikke opprette SoMe-utkast.');
          return;
        }
        setState('done');
        setMessage(typeof data.message === 'string' ? data.message : 'SoMe-utkast lagt i køen.');
        if (typeof data.adminUrl === 'string') setAdminUrl(data.adminUrl);
      } catch {
        setState('error');
        setMessage('Kunne ikke opprette SoMe-utkast.');
      }
    });
  }, [sakId, sakTitle]);

  return (
    <div
      className="rounded-xl border border-border bg-card p-4 shadow-sm"
      data-testid="admin-sak-some-draft"
    >
      <h2 className="text-base font-semibold text-foreground">SoMe-utkast fra sak</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Lager et utkast til sosiale medier basert på saksfakta. Utkastet havner i utkastkøen som «til
        godkjenning» — ingenting publiseres automatisk.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={createDraft}
          className={cn(
            'inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-medium text-brand-foreground hover:opacity-90 disabled:opacity-50',
          )}
          data-testid="admin-sak-some-draft-create"
        >
          {pending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : state === 'done' ? (
            <CheckCircle2 className="h-4 w-4" aria-hidden />
          ) : null}
          Lag SoMe-utkast fra sak
        </button>
        {adminUrl ? (
          <Link
            href={adminUrl}
            className="inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-sm font-medium text-brand hover:bg-muted"
          >
            Åpne i publiseringsstudio
          </Link>
        ) : null}
      </div>
      {message ? (
        <p
          className={cn('mt-2 text-sm', state === 'error' ? 'text-destructive' : 'text-muted-foreground')}
          role="status"
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}