import type { OrdVsHandlingFormPayload, OrdVsHandlingValidationResult } from '@/lib/admin/ord-vs-handling/types';

export const ORD_VS_HANDLING_FACT_RECEIPT_SCHEMA = 'fm-admin-ord-vs-handling-fact-receipt-v1';

export type OrdVsHandlingInternalFactReceipt = {
  schema: typeof ORD_VS_HANDLING_FACT_RECEIPT_SCHEMA;
  hindsight: true;
  generator: 'fm-admin-ord-vs-handling';
  generatedAt: string;
  summary: string;
  sources: Array<{ label: string; url: string; note?: string }>;
  verified_dates: Array<{ label: string; value: string; source?: string }>;
  verified_numbers: Array<{ label: string; value: string; source?: string }>;
  party_checks: Array<{ actor: string; ok: boolean; note?: string }>;
  attribution_checks: Array<{ actor: string; ok: boolean; note?: string }>;
  alternative_proposal_check: { ok: boolean; reference: string | null; note: string | null };
  motpart: {
    status: 'present' | 'missing' | 'unchecked';
    label?: string;
    note?: string;
  };
  document_ids: {
    sak_id: string;
    actor_id?: string | null;
    party_code?: string | null;
  };
  warnings: string[];
};

const SUBJECT_KIND_LABELS: Record<OrdVsHandlingFormPayload['subject']['kind'], string> = {
  enkeltpolitiker: 'Enkeltpolitiker',
  partilinje: 'Partilinje',
  etat: 'Etat',
  regjering: 'Regjering',
};

const VOTE_LABELS: Record<OrdVsHandlingFormPayload['stortingetVote']['position'], string> = {
  for: 'For',
  mot: 'Mot',
  blank: 'Blank',
  ikke_tilstede: 'Ikke til stede',
  ikke_verifisert: 'Ikke verifisert',
};

export function buildOrdVsHandlingFactReceipt(
  form: OrdVsHandlingFormPayload,
  validation: OrdVsHandlingValidationResult,
): OrdVsHandlingInternalFactReceipt {
  const actorLabel = `${SUBJECT_KIND_LABELS[form.subject.kind]}: ${form.subject.actorName}`;

  const warnings = validation.issues
    .filter((issue) => issue.severity === 'warning')
    .map((issue) => issue.message);

  if (validation.textFlags.motiveWords.length > 0) {
    warnings.push(
      `Tekstsjekk flagget mulige motivord: ${validation.textFlags.motiveWords.join(', ')}.`,
    );
  }

  const motpart =
    form.counterpart.mode === 'missing_documents'
      ? {
          status: 'missing' as const,
          label: 'Motpartens syn',
          note:
            form.counterpart.missingNote ??
            'Motpartens syn foreligger ikke i dokumentene ennå.',
        }
      : {
          status: 'present' as const,
          label: 'Motpartens syn dokumentert',
          note: [form.counterpart.oppositionView, form.counterpart.governmentView]
            .filter(Boolean)
            .join('\n---\n'),
        };

  return {
    schema: ORD_VS_HANDLING_FACT_RECEIPT_SCHEMA,
    hindsight: true,
    generator: 'fm-admin-ord-vs-handling',
    generatedAt: new Date().toISOString(),
    summary: `Løftesjekk for ${actorLabel}. Uttalelse ${form.statement.date}. Votering sak ${form.stortingetVote.issueId} ${form.stortingetVote.date} (${VOTE_LABELS[form.stortingetVote.position]}).`,
    sources: [
      {
        label: 'Primærkilde uttalelse',
        url: form.statement.primarySourceUrl,
      },
      {
        label: 'Primærkilde votering (Stortinget)',
        url: form.stortingetVote.primarySourceUrl,
        note: form.stortingetVote.voteNote ?? undefined,
      },
    ],
    verified_dates: [
      { label: 'Uttalelse / løfte', value: form.statement.date },
      { label: 'Votering i Stortinget', value: form.stortingetVote.date },
    ],
    verified_numbers: [{ label: 'Sak-ID', value: form.stortingetVote.issueId }],
    party_checks: [
      {
        actor: form.subject.actorName,
        ok: form.alternativeProposal.checked,
        note: form.alternativeProposal.checked
          ? form.alternativeProposal.reference ?? 'Alternativt forslag sjekket'
          : 'Alternativt forslag ikke bekreftet sjekket',
      },
    ],
    attribution_checks: [
      {
        actor: actorLabel,
        ok: validation.textFlags.motiveWords.length === 0,
        note:
          validation.textFlags.motiveWords.length === 0
            ? 'Ingen motivord flagget i fritekst'
            : `Motivord flagget: ${validation.textFlags.motiveWords.join(', ')}`,
      },
    ],
    alternative_proposal_check: {
      ok: form.alternativeProposal.checked,
      reference: form.alternativeProposal.reference,
      note: form.alternativeProposal.rationale,
    },
    motpart,
    document_ids: {
      sak_id: form.stortingetVote.issueId,
      actor_id: form.subject.actorId,
      party_code: form.subject.partyCode,
    },
    warnings,
  };
}

export function factReceiptToCmsString(receipt: OrdVsHandlingInternalFactReceipt): string {
  return JSON.stringify(receipt, null, 2);
}