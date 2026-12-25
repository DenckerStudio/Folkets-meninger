'use client';

import { useCallback, useEffect, useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Loader2 } from 'lucide-react';
import type { EditorialInsightDraftKind } from '@/lib/admin/editorial-insight/types';
import type { EditorialInsightPeriodDays } from '@/lib/admin/editorial-insight/period';
import { godkjenningHref } from '@/lib/admin/hub-routes';
import Link from 'next/link';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

type DraftDialogTarget =
  | { kind: 'page'; item: import('@/lib/admin/editorial-insight/types').EditorialInsightTopPageRow }
  | {
      kind: 'search';
      item: import('@/lib/admin/editorial-insight/types').EditorialInsightSearchRow;
    }
  | {
      kind: 'feedback';
      item: import('@/lib/admin/editorial-insight/types').EditorialInsightFeedbackRow;
    };

type EditorialInsightDraftDialogProps = {
  open: boolean;
  onClose: () => void;
  target: DraftDialogTarget | null;
  periodDays: EditorialInsightPeriodDays;
};

type DraftResult =
  | {
      mode: 'cms';
      draft: { id: string; slug: string; adminUrl: string; created: boolean };
    }
  | { mode: 'template'; template: string };

export function EditorialInsightDraftDialog({
  open,
  onClose,
  target,
  periodDays,
}: EditorialInsightDraftDialogProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<DraftResult | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) {
      setPending(false);
      setError('');
      setResult(null);
      setCopied(false);
    }
  }, [open, target]);

  const submitDraft = useCallback(async () => {
    if (!target) return;
    setPending(true);
    setError('');
    setResult(null);
    try {
      const body: Record<string, unknown> = {
        kind: target.kind as EditorialInsightDraftKind,
        periodDays,
      };
      if (target.kind === 'page') body.page = target.item;
      if (target.kind === 'search') body.search = target.item;
      if (target.kind === 'feedback') body.feedback = target.item;

      const res = await fetch('/api/admin/editorial-insight/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as DraftResult & { error?: string };
      if (!res.ok) {
        setError(typeof json.error === 'string' ? json.error : 'Kunne ikke lagre utkast.');
        return;
      }
      setResult(json);
    } catch {
      setError('Kunne ikke lagre utkast.');
    } finally {
      setPending(false);
    }
  }, [periodDays, target]);

  const copyTemplate = useCallback(async () => {
    if (result?.mode !== 'template') return;
    try {
      await navigator.clipboard.writeText(result.template);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }, [result]);

  const title =
    target?.kind === 'page'
      ? 'Lag bloggutkast fra side'
      : target?.kind === 'search'
        ? 'Lag bloggutkast fra søk'
        : 'Lag bloggutkast fra tilbakemelding';

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description="Utkast lagres som redaksjonelt CMS-utkast. Ingenting publiseres automatisk."
      footer={
        result ? (
          <button
            type="button"
            onClick={onClose}
            className={cn(
              'inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-medium text-brand-foreground hover:opacity-90',
              VURDER_FOCUS_RING,
            )}
          >
            Lukk
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={onClose}
              disabled={pending}
              className={cn(
                'inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-sm font-medium text-foreground hover:bg-muted',
                VURDER_FOCUS_RING,
              )}
            >
              Avbryt
            </button>
            <button
              type="button"
              onClick={() => void submitDraft()}
              disabled={pending || !target}
              className={cn(
                'inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-medium text-brand-foreground hover:opacity-90',
                VURDER_FOCUS_RING,
              )}
            >
              {pending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
                  Lagrer…
                </>
              ) : (
                'Opprett utkast'
              )}
            </button>
          </>
        )
      }
    >
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      {result?.mode === 'cms' ? (
        <div className="space-y-3 text-sm text-foreground">
          <p role="status">
            {result.draft.created
              ? 'Utkastet ble opprettet i CMS.'
              : 'Et eksisterende utkast med samme slug ble funnet.'}
          </p>
          <p className="text-muted-foreground">
            Gå til godkjenning for å redigere og publisere manuelt.
          </p>
          <Link
            href={godkjenningHref('blogginnlegg')}
            className="inline-flex min-h-11 items-center text-brand underline-offset-4 hover:underline"
          >
            Åpne bloggutkast →
          </Link>
        </div>
      ) : null}

      {result?.mode === 'template' ? (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground" role="status">
            CMS er ikke tilgjengelig. Kopier malen under og lim inn manuelt.
          </p>
          <textarea
            readOnly
            value={result.template}
            className="min-h-[220px] w-full rounded-lg border border-border bg-muted/30 p-3 font-mono text-xs text-foreground"
            aria-label="Utkast-mal"
          />
          <button
            type="button"
            onClick={() => void copyTemplate()}
            className={cn(
              'inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-sm font-medium hover:bg-muted',
              VURDER_FOCUS_RING,
            )}
          >
            {copied ? 'Kopiert' : 'Kopier mal'}
          </button>
        </div>
      ) : null}

      {!result && target ? (
        <p className="text-sm text-muted-foreground">
          Vi forhåndsutfyller tittel, kildereferanse og nøkkelspørsmål basert på valgt punkt.
        </p>
      ) : null}
    </Dialog>
  );
}