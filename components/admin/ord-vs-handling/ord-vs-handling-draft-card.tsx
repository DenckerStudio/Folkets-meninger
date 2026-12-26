'use client';

import { useMemo, useState } from 'react';
import { AlertTriangle, Check, ChevronDown, ChevronUp, ExternalLink, Loader2, Pencil, X } from 'lucide-react';
import { RedaksjonspultFaktakvitteringPanel } from '@/components/admin/redaksjonspult-faktakvittering-panel';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { assessOrdVsHandlingApprovalReadiness } from '@/lib/admin/ord-vs-handling/approval-gate';
import {
  isOrdVsHandlingVoteVerified,
  ordVsHandlingVotePositionLabel,
} from '@/lib/admin/ord-vs-handling/vote-verification';
import {
  ORD_VS_HANDLING_WORKFLOW_STATUS_LABELS,
} from '@/lib/admin/ord-vs-handling/workflow-status';
import type { OrdVsHandlingDraftRow } from '@/lib/admin/ord-vs-handling/types';
import { parseEditorialFactReceipt } from '@/lib/admin/redaksjonspult/fact-receipt-display';
import { formatMediumDateTime } from '@/lib/format/date';
import { cn } from '@/lib/utils';

type Props = {
  draft: OrdVsHandlingDraftRow;
  onDraftUpdated: (draft: OrdVsHandlingDraftRow) => void;
  onEdit: (draft: OrdVsHandlingDraftRow) => void;
  disabled?: boolean;
};

function alternativeCheckFromReceipt(
  receipt: Record<string, unknown>,
): { ok: boolean; note: string | null } | null {
  const raw = receipt.alternative_proposal_check;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  return {
    ok: record.ok === true,
    note: typeof record.note === 'string' ? record.note : null,
  };
}

export function OrdVsHandlingDraftCard({
  draft,
  onDraftUpdated,
  onEdit,
  disabled = false,
}: Props) {
  const [expanded, setExpanded] = useState(draft.workflowStatus === 'til_vurdering');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const readiness = useMemo(
    () => assessOrdVsHandlingApprovalReadiness(draft.formPayload),
    [draft.formPayload],
  );

  const receiptJson = useMemo(
    () => JSON.stringify(draft.internalFactReceipt, null, 2),
    [draft.internalFactReceipt],
  );
  const parsedReceipt = useMemo(
    () => parseEditorialFactReceipt(receiptJson),
    [receiptJson],
  );
  const altFromReceipt = useMemo(
    () => alternativeCheckFromReceipt(draft.internalFactReceipt),
    [draft.internalFactReceipt],
  );

  const sourceLinks = useMemo(
    () => [
      {
        label: 'Primærkilde uttalelse',
        url: draft.formPayload.statement.primarySourceUrl,
      },
      {
        label: 'Primærkilde votering',
        url: draft.formPayload.stortingetVote.primarySourceUrl,
      },
    ].filter((entry) => entry.url?.trim()),
    [draft.formPayload],
  );

  const statusLabel = ORD_VS_HANDLING_WORKFLOW_STATUS_LABELS[draft.workflowStatus];
  const canAct = draft.workflowStatus === 'til_vurdering' && !disabled;
  const voteVerified = isOrdVsHandlingVoteVerified(draft.formPayload.stortingetVote.position);

  async function approve() {
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch(
        `/api/admin/ord-vs-handling/drafts/${encodeURIComponent(draft.id)}/approve`,
        { method: 'POST' },
      );
      const data = (await res.json()) as {
        error?: string;
        draft?: OrdVsHandlingDraftRow;
        cms?: { adminUrl?: string; slug?: string };
        blockers?: string[];
      };
      if (!res.ok) {
        setStatus(data.error ?? 'Godkjenning feilet.');
        return;
      }
      if (data.draft) onDraftUpdated(data.draft);
      const cmsHint = data.cms?.adminUrl ?? data.cms?.slug;
      setStatus(
        cmsHint
          ? `Sendt som CMS-utkast (${cmsHint}) — ikke publisert.`
          : 'Godkjent og sendt til CMS som utkast.',
      );
    } catch {
      setStatus('Godkjenning feilet.');
    } finally {
      setBusy(false);
    }
  }

  async function reject() {
    if (rejectReason.trim().length < 8) {
      setStatus('Skriv en kort begrunnelse (minst 8 tegn).');
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch(
        `/api/admin/ord-vs-handling/drafts/${encodeURIComponent(draft.id)}/reject`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason: rejectReason.trim() }),
        },
      );
      const data = (await res.json()) as { error?: string; draft?: OrdVsHandlingDraftRow };
      if (!res.ok) {
        setStatus(data.error ?? 'Avvisning feilet.');
        return;
      }
      if (data.draft) onDraftUpdated(data.draft);
      setRejectOpen(false);
      setRejectReason('');
      setStatus('Utkastet er avvist.');
    } catch {
      setStatus('Avvisning feilet.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SurfaceCard className="min-w-0 space-y-4 p-4 sm:p-5" padded={false}>
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                'rounded-full px-2.5 py-0.5 text-xs font-medium',
                draft.workflowStatus === 'til_vurdering' &&
                  'bg-brand/15 text-brand',
                draft.workflowStatus === 'godkjent_cms' &&
                  'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200',
                draft.workflowStatus === 'avvist' &&
                  'bg-muted text-muted-foreground',
              )}
            >
              {statusLabel}
            </span>
            {draft.source === 'n8n' ? (
              <span className="text-xs text-muted-foreground">Fra n8n</span>
            ) : null}
            {!voteVerified ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-950 dark:bg-amber-950/50 dark:text-amber-100">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden />
                Mangler verifisert votering – bekreft før godkjenning til CMS
              </span>
            ) : null}
          </div>
          <h3 className="text-base font-semibold text-foreground break-words">
            {draft.workingTitle}
          </h3>
          <p className="text-xs text-muted-foreground">
            Oppdatert {formatMediumDateTime(draft.updatedAt)} · Sak{' '}
            {draft.formPayload.stortingetVote.issueId}
          </p>
          {draft.rejectionReason ? (
            <p className="text-sm text-muted-foreground">
              Avvist: {draft.rejectionReason}
            </p>
          ) : null}
          {draft.cmsSlug ? (
            <p className="text-sm text-brand">
              CMS-slug: <span className="font-mono">{draft.cmsSlug}</span>
            </p>
          ) : null}
        </div>
        <div className="flex w-full min-w-0 flex-wrap gap-2 sm:w-auto sm:justify-end">
          <Button
            type="button"
            variant="outline"
            className="min-h-11 flex-1 sm:flex-none"
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? (
              <>
                <ChevronUp className="mr-2 h-4 w-4" aria-hidden />
                Skjul detaljer
              </>
            ) : (
              <>
                <ChevronDown className="mr-2 h-4 w-4" aria-hidden />
                Vis detaljer
              </>
            )}
          </Button>
          {canAct ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11 flex-1 sm:flex-none"
              disabled={busy}
              onClick={() => onEdit(draft)}
            >
              <Pencil className="mr-2 h-4 w-4" aria-hidden />
              Rediger
            </Button>
          ) : null}
        </div>
      </div>

      {expanded ? (
        <div className="min-w-0 space-y-4 border-t border-border pt-4">
          <div className="grid min-w-0 gap-3 text-sm sm:grid-cols-2">
            <MotionFactRow
              label="Uttalelse"
              date={draft.formPayload.statement.date}
              url={draft.formPayload.statement.primarySourceUrl}
            />
            <MotionFactRow
              label="Votering"
              date={draft.formPayload.stortingetVote.date}
              url={draft.formPayload.stortingetVote.primarySourceUrl}
              detail={`Stemmegivning: ${ordVsHandlingVotePositionLabel(
                draft.formPayload.stortingetVote.position,
              )}`}
            />
          </div>

          <div
            className={cn(
              'rounded-xl border p-3 text-sm',
              draft.formPayload.alternativeProposal.checked
                ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/50 dark:bg-emerald-950/20'
                : 'border-amber-200 bg-amber-50/80 dark:border-amber-900/60 dark:bg-amber-950/30',
            )}
          >
            <p className="font-medium text-foreground">Alternativt forslag i Stortinget</p>
            <p className="mt-1 text-muted-foreground">
              {draft.formPayload.alternativeProposal.checked
                ? 'Bekreftet sjekket (alternativeProposalChecked).'
                : 'Ikke bekreftet — 1-klikks godkjenning er blokkert.'}
              {draft.formPayload.alternativeProposal.reference
                ? ` Referanse: ${draft.formPayload.alternativeProposal.reference}`
                : ''}
            </p>
            {altFromReceipt && !altFromReceipt.ok ? (
              <p className="mt-2 text-muted-foreground">{altFromReceipt.note}</p>
            ) : null}
          </div>

          <RedaksjonspultFaktakvitteringPanel parsed={parsedReceipt} sourceLinks={sourceLinks} />
        </div>
      ) : null}

      {canAct ? (
        <div className="space-y-3 border-t border-border pt-4">
          {!readiness.canApprove ? (
            <ServerWarningList blockers={readiness.blockers} />
          ) : null}
          <div className="flex min-w-0 flex-wrap gap-2">
            <Button
              type="button"
              className="min-h-11 flex-1 sm:flex-none"
              disabled={busy || !readiness.canApprove}
              onClick={() => void approve()}
            >
              {busy ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Check className="mr-2 h-4 w-4" aria-hidden />
              )}
              Godkjenn og send til CMS (utkast)
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 flex-1 sm:flex-none"
              disabled={busy}
              onClick={() => setRejectOpen((v) => !v)}
            >
              <X className="mr-2 h-4 w-4" aria-hidden />
              Avvis
            </Button>
          </div>
          {rejectOpen ? (
            <div className="space-y-2">
              <Textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Kort begrunnelse for avvisning …"
                className="min-h-[88px]"
              />
              <Button
                type="button"
                variant="destructive"
                className="min-h-11"
                disabled={busy}
                onClick={() => void reject()}
              >
                Bekreft avvisning
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      {status ? (
        <p className="text-sm text-muted-foreground" role="status">
          {status}
        </p>
      ) : null}
    </SurfaceCard>
  );
}

function MotionFactRow(props: { label: string; date: string; url: string; detail?: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-muted/20 p-3">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {props.label}
      </p>
      <p className="mt-1 font-medium text-foreground">{props.date}</p>
      {props.detail ? (
        <p className="mt-1 text-sm text-muted-foreground">{props.detail}</p>
      ) : null}
      {props.url ? (
        <a
          href={props.url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-flex min-h-11 max-w-full items-center gap-1 break-all text-sm text-brand hover:underline"
        >
          <span className="break-all">Primærkilde</span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
        </a>
      ) : null}
    </div>
  );
}

function ServerWarningList({ blockers }: { blockers: string[] }) {
  if (blockers.length === 0) return null;
  return (
    <ul className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-sm dark:border-amber-900/60 dark:bg-amber-950/30">
      <li className="flex items-center gap-2 font-medium text-foreground">
        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-800 dark:text-amber-200" aria-hidden />
        Godkjenning er blokkert
      </li>
      {blockers.map((line) => (
        <li key={line} className="text-muted-foreground">
          {line}
        </li>
      ))}
    </ul>
  );
}