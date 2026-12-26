import type { OrdVsHandlingFormPayload } from '@/lib/admin/ord-vs-handling/types';

export function emptyOrdVsHandlingForm(): OrdVsHandlingFormPayload {
  return {
    workingTitle: '',
    subject: {
      kind: 'partilinje',
      actorName: '',
      partyCode: null,
      actorId: null,
    },
    statement: {
      date: '',
      summary: '',
      primarySourceUrl: '',
    },
    stortingetVote: {
      issueId: '',
      date: '',
      position: 'for',
      primarySourceUrl: '',
      voteNote: null,
    },
    alternativeProposal: {
      checked: false,
      reference: null,
      rationale: null,
    },
    counterpart: {
      mode: 'missing_documents',
      oppositionView: null,
      governmentView: null,
      missingNote: 'Motpartens syn foreligger ikke i dokumentene ennå.',
    },
    articleMarkdown: null,
  };
}

export const ORD_VS_HANDLING_SUBJECT_KIND_LABELS: Record<
  OrdVsHandlingFormPayload['subject']['kind'],
  string
> = {
  enkeltpolitiker: 'Enkeltpolitiker',
  partilinje: 'Partilinje',
  etat: 'Etat',
  regjering: 'Regjering',
};

export const ORD_VS_HANDLING_VOTE_LABELS: Record<
  OrdVsHandlingFormPayload['stortingetVote']['position'],
  string
> = {
  for: 'For',
  mot: 'Mot',
  blank: 'Blank',
  ikke_tilstede: 'Ikke til stede',
  ikke_verifisert: 'Ikke verifisert (må bekreftes)',
};