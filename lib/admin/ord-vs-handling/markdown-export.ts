import type { OrdVsHandlingFormPayload } from '@/lib/admin/ord-vs-handling/types';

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

export function buildOrdVsHandlingArticleMarkdown(form: OrdVsHandlingFormPayload): string {
  const partyLine = form.subject.partyCode
    ? `\n- **Parti:** ${form.subject.partyCode}`
    : '';

  const counterpartSection =
    form.counterpart.mode === 'missing_documents'
      ? `*Motpartens syn foreligger ikke i dokumentene ennå.*\n\n${form.counterpart.missingNote ?? ''}`
      : `**Opposisjon / motpart:**\n${form.counterpart.oppositionView ?? ''}\n\n**Regjering / flertall:**\n${form.counterpart.governmentView ?? ''}`;

  const altSection = form.alternativeProposal.checked
    ? `- Bekreftet sjekk av alternativt forslag i Stortinget.\n- Referanse: ${form.alternativeProposal.reference ?? '—'}${form.alternativeProposal.rationale ? `\n- Merknad: ${form.alternativeProposal.rationale}` : ''}`
    : `- *(Sjekk av alternativt forslag ikke fullført i skjemaet.)*`;

  const core = `## Ord vs. handling

**${form.workingTitle}**

### Aktør
- **Type:** ${SUBJECT_KIND_LABELS[form.subject.kind]}
- **Navn:** ${form.subject.actorName}${partyLine}

### Uttalelse / løfte
- **Dato:** ${form.statement.date}
- **Sammendrag:** ${form.statement.summary}
- **Primærkilde:** ${form.statement.primarySourceUrl}

### Votering i Stortinget
- **Sak-ID:** ${form.stortingetVote.issueId}
- **Dato:** ${form.stortingetVote.date}
- **Stemme:** ${VOTE_LABELS[form.stortingetVote.position]}
- **Kilde:** ${form.stortingetVote.primarySourceUrl}${form.stortingetVote.voteNote ? `\n- **Merknad:** ${form.stortingetVote.voteNote}` : ''}

### Alternativt forslag (obligatorisk sjekk ved «stemt mot»)
${altSection}

### Motpartens syn
${counterpartSection}
`;

  if (form.articleMarkdown) {
    return `${core}\n### Redaksjonell brødtekst\n\n${form.articleMarkdown}`;
  }
  return core;
}