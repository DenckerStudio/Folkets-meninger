import {
  ORD_VS_HANDLING_COUNTERPART_MODES,
  ORD_VS_HANDLING_SUBJECT_KINDS,
  type OrdVsHandlingFormPayload,
  type OrdVsHandlingValidationIssue,
  type OrdVsHandlingValidationResult,
} from '@/lib/admin/ord-vs-handling/types';
import { normalizeOrdVsHandlingVotePosition } from '@/lib/admin/ord-vs-handling/vote-verification';
import {
  containsRelativeTimeWords,
  isExactIsoDate,
  scanWithVoteAgainstContext,
} from '@/lib/admin/ord-vs-handling/text-guard';

const STORTINGET_HOST = 'stortinget.no';

function pushIssue(
  issues: OrdVsHandlingValidationIssue[],
  field: string,
  message: string,
  severity: OrdVsHandlingValidationIssue['severity'] = 'error',
): void {
  issues.push({ field, message, severity });
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function isStortingetUrl(value: string): boolean {
  if (!isHttpUrl(value)) return false;
  try {
    const host = new URL(value.trim()).hostname.toLowerCase();
    return host === STORTINGET_HOST || host.endsWith(`.${STORTINGET_HOST}`);
  } catch {
    return false;
  }
}

function asKind(value: unknown): string | null {
  return typeof value === 'string' ? value.trim() : null;
}

export function normalizeOrdVsHandlingForm(raw: unknown): OrdVsHandlingFormPayload | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const subjectRaw = record.subject;
  const statementRaw = record.statement;
  const voteRaw = record.stortingetVote ?? record.vote;
  const altRaw = record.alternativeProposal ?? record.alternativtForslag;
  const counterpartRaw = record.counterpart ?? record.motpart;

  if (
    !subjectRaw ||
    typeof subjectRaw !== 'object' ||
    !statementRaw ||
    typeof statementRaw !== 'object' ||
    !voteRaw ||
    typeof voteRaw !== 'object' ||
    !altRaw ||
    typeof altRaw !== 'object' ||
    !counterpartRaw ||
    typeof counterpartRaw !== 'object'
  ) {
    return null;
  }

  const subject = subjectRaw as Record<string, unknown>;
  const statement = statementRaw as Record<string, unknown>;
  const vote = voteRaw as Record<string, unknown>;
  const alt = altRaw as Record<string, unknown>;
  const counterpart = counterpartRaw as Record<string, unknown>;

  const kind = asKind(subject.kind);
  if (!kind || !(ORD_VS_HANDLING_SUBJECT_KINDS as readonly string[]).includes(kind)) {
    return null;
  }

  const position = normalizeOrdVsHandlingVotePosition(vote.position);

  const mode = asKind(counterpart.mode);
  if (!mode || !(ORD_VS_HANDLING_COUNTERPART_MODES as readonly string[]).includes(mode)) {
    return null;
  }

  const actorName = typeof subject.actorName === 'string' ? subject.actorName.trim() : '';
  if (!actorName) return null;

  return {
    workingTitle: typeof record.workingTitle === 'string' ? record.workingTitle.trim() : '',
    subject: {
      kind: kind as OrdVsHandlingFormPayload['subject']['kind'],
      actorName,
      partyCode:
        typeof subject.partyCode === 'string' ? subject.partyCode.trim() || null : null,
      actorId: typeof subject.actorId === 'string' ? subject.actorId.trim() || null : null,
    },
    statement: {
      date: typeof statement.date === 'string' ? statement.date.trim() : '',
      summary: typeof statement.summary === 'string' ? statement.summary.trim() : '',
      primarySourceUrl:
        typeof statement.primarySourceUrl === 'string' ? statement.primarySourceUrl.trim() : '',
    },
    stortingetVote: {
      issueId: typeof vote.issueId === 'string' ? vote.issueId.trim() : '',
      date: typeof vote.date === 'string' ? vote.date.trim() : '',
      position,
      primarySourceUrl:
        typeof vote.primarySourceUrl === 'string' ? vote.primarySourceUrl.trim() : '',
      voteNote: typeof vote.voteNote === 'string' ? vote.voteNote.trim() || null : null,
    },
    alternativeProposal: {
      checked: alt.checked === true,
      reference: typeof alt.reference === 'string' ? alt.reference.trim() || null : null,
      rationale: typeof alt.rationale === 'string' ? alt.rationale.trim() || null : null,
    },
    counterpart: {
      mode: mode as OrdVsHandlingFormPayload['counterpart']['mode'],
      oppositionView:
        typeof counterpart.oppositionView === 'string'
          ? counterpart.oppositionView.trim() || null
          : null,
      governmentView:
        typeof counterpart.governmentView === 'string'
          ? counterpart.governmentView.trim() || null
          : null,
      missingNote:
        typeof counterpart.missingNote === 'string' ? counterpart.missingNote.trim() || null : null,
    },
    articleMarkdown:
      typeof record.articleMarkdown === 'string' ? record.articleMarkdown.trim() || null : null,
  };
}

export function validateOrdVsHandlingForm(
  form: OrdVsHandlingFormPayload,
): OrdVsHandlingValidationResult {
  const issues: OrdVsHandlingValidationIssue[] = [];

  if (!form.workingTitle || form.workingTitle.length < 4) {
    pushIssue(issues, 'workingTitle', 'Arbeidstittel må ha minst fire tegn.');
  }
  if (form.workingTitle.length > 200) {
    pushIssue(issues, 'workingTitle', 'Arbeidstittel er for lang (maks 200 tegn).');
  }

  if (!form.subject.actorName) {
    pushIssue(issues, 'subject.actorName', 'Navn på aktør er påkrevd.');
  }

  if (
    (form.subject.kind === 'enkeltpolitiker' || form.subject.kind === 'partilinje') &&
    !form.subject.partyCode
  ) {
    pushIssue(
      issues,
      'subject.partyCode',
      'Partikode bør fylles ut for politiker eller partilinje.',
      'warning',
    );
  }

  for (const [field, dateValue] of [
    ['statement.date', form.statement.date],
    ['stortingetVote.date', form.stortingetVote.date],
  ] as const) {
    if (!isExactIsoDate(dateValue)) {
      pushIssue(
        issues,
        field,
        'Bruk eksakt dato på formen ÅÅÅÅ-MM-DD (ingen relative tidsord i datofelt).',
      );
    } else if (containsRelativeTimeWords(dateValue)) {
      pushIssue(issues, field, 'Datofeltet inneholder ugyldige relative tidsord.');
    }
  }

  if (!form.statement.summary || form.statement.summary.length < 20) {
    pushIssue(issues, 'statement.summary', 'Sammendrag av uttalelse må ha minst 20 tegn.');
  }
  if (form.statement.summary.length > 4000) {
    pushIssue(issues, 'statement.summary', 'Sammendrag er for langt (maks 4000 tegn).');
  }

  if (!isHttpUrl(form.statement.primarySourceUrl)) {
    pushIssue(issues, 'statement.primarySourceUrl', 'Primærkilde må være en gyldig http(s)-URL.');
  }

  if (form.stortingetVote.position === 'ikke_verifisert') {
    pushIssue(
      issues,
      'stortingetVote.position',
      'Votering er ikke verifisert mot Stortinget — bekreft stemmegivning før godkjenning.',
      'warning',
    );
  }

  if (!/^\d{3,12}$/.test(form.stortingetVote.issueId)) {
    pushIssue(issues, 'stortingetVote.issueId', 'Sak-ID må være et tall (Stortinget).');
  }
  if (!isStortingetUrl(form.stortingetVote.primarySourceUrl)) {
    pushIssue(
      issues,
      'stortingetVote.primarySourceUrl',
      'Stemmer-kilden må peke til stortinget.no.',
    );
  }

  const needsAltCheck =
    form.stortingetVote.position === 'mot' ||
    /\b(stemte|stemt|stemmer)\s+mot\b/i.test(form.statement.summary);
  if (needsAltCheck && !form.alternativeProposal.checked) {
    pushIssue(
      issues,
      'alternativeProposal.checked',
      'Du må bekrefte at du har sjekket om partiet fremmet eget alternativt forslag før du beskriver stemt mot.',
    );
  }
  if (form.alternativeProposal.checked && !form.alternativeProposal.reference) {
    pushIssue(
      issues,
      'alternativeProposal.reference',
      'Oppgi referanse eller dokumentasjon for sjekken av alternativt forslag.',
    );
  }

  if (form.counterpart.mode === 'both_sides') {
    if (!form.counterpart.oppositionView || form.counterpart.oppositionView.length < 10) {
      pushIssue(
        issues,
        'counterpart.oppositionView',
        'Beskriv motpartens syn (minst 10 tegn) eller velg at synet ikke foreligger ennå.',
      );
    }
    if (!form.counterpart.governmentView || form.counterpart.governmentView.length < 10) {
      pushIssue(
        issues,
        'counterpart.governmentView',
        'Beskriv regjeringens / flertallets syn (minst 10 tegn) eller velg at synet ikke foreligger ennå.',
      );
    }
  } else {
    if (!form.counterpart.missingNote || form.counterpart.missingNote.length < 8) {
      pushIssue(
        issues,
        'counterpart.missingNote',
        'Marker eksplisitt at motpartens syn ikke foreligger, med en kort begrunnelse.',
      );
    }
  }

  const textFields = [
    form.workingTitle,
    form.statement.summary,
    form.stortingetVote.voteNote ?? '',
    form.alternativeProposal.rationale ?? '',
    form.counterpart.oppositionView ?? '',
    form.counterpart.governmentView ?? '',
    form.counterpart.missingNote ?? '',
    form.articleMarkdown ?? '',
  ];

  const textFlags = scanWithVoteAgainstContext(
    textFields,
    form.stortingetVote.position,
    form.alternativeProposal.checked,
  );

  if (textFlags.relativeTime.length > 0) {
    pushIssue(
      issues,
      'text',
      `Fjern relative tidsord i teksten: ${textFlags.relativeTime.join(', ')}.`,
    );
  }
  if (textFlags.motiveWords.length > 0) {
    pushIssue(
      issues,
      'text',
      `Mulig motivtilskrivning — vurder omformulering (${textFlags.motiveWords.join(', ')}).`,
      'warning',
    );
  }
  if (textFlags.votedAgainstWithoutCheck && form.alternativeProposal.checked === false) {
    pushIssue(
      issues,
      'alternativeProposal.checked',
      'Teksten beskriver stemt mot uten bekreftet sjekk av alternativt forslag.',
    );
  }

  const blocking = issues.filter((issue) => issue.severity === 'error');
  return {
    ok: blocking.length === 0,
    issues,
    textFlags: {
      relativeTime: textFlags.relativeTime,
      motiveWords: textFlags.motiveWords,
    },
  };
}