import type { OrdVsHandlingFormPayload, OrdVsHandlingValidationResult } from '@/lib/admin/ord-vs-handling/types';
import { validateOrdVsHandlingForm } from '@/lib/admin/ord-vs-handling/validation';
import { isOrdVsHandlingVoteVerified } from '@/lib/admin/ord-vs-handling/vote-verification';

export type OrdVsHandlingApprovalReadiness = {
  canApprove: boolean;
  blockers: string[];
  validation: OrdVsHandlingValidationResult;
};

/** Blokkerer 1-klikks godkjenning når obligatoriske sjekker eller kilder mangler. */
export function assessOrdVsHandlingApprovalReadiness(
  form: OrdVsHandlingFormPayload,
  validationInput?: OrdVsHandlingValidationResult,
): OrdVsHandlingApprovalReadiness {
  const validation = validationInput ?? validateOrdVsHandlingForm(form);
  const blockers: string[] = [];

  for (const issue of validation.issues) {
    if (issue.severity === 'error') {
      blockers.push(issue.message);
    }
  }

  if (!form.alternativeProposal.checked) {
    blockers.push(
      'Alternativt forslag i Stortinget er ikke bekreftet sjekket (alternativeProposalChecked).',
    );
  }

  if (!form.statement.date?.trim() || !form.stortingetVote.date?.trim()) {
    blockers.push('Eksakte datoer for uttalelse og votering må være utfylt.');
  }

  if (!form.statement.primarySourceUrl?.trim() || !form.stortingetVote.primarySourceUrl?.trim()) {
    blockers.push('Primærkilder for uttalelse og votering må være utfylt.');
  }

  if (!isOrdVsHandlingVoteVerified(form.stortingetVote.position)) {
    blockers.push('Mangler verifisert votering — bekreft stemmegivning før godkjenning til CMS.');
  }

  const uniqueBlockers = [...new Set(blockers)];

  return {
    canApprove: uniqueBlockers.length === 0 && validation.ok,
    blockers: uniqueBlockers,
    validation,
  };
}