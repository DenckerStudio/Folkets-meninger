import { createHash } from 'node:crypto';
import type { OrdVsHandlingFormPayload } from '@/lib/admin/ord-vs-handling/types';

/** Idempotensnøkkel for n8n: samme sak, uttalelsesdato og aktør gir én rad. */
export function buildOrdVsHandlingIngestFingerprint(form: OrdVsHandlingFormPayload): string {
  const actorKey = (form.subject.actorId?.trim() || form.subject.actorName.trim()).toLowerCase();
  const statementSnippet = form.statement.summary.trim().slice(0, 120).toLowerCase();
  const canonical = [
    form.stortingetVote.issueId.trim(),
    form.statement.date.trim(),
    actorKey,
    statementSnippet,
  ].join('|');

  return createHash('sha256').update(canonical, 'utf8').digest('hex');
}