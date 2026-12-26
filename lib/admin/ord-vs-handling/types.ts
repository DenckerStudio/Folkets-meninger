import type { OrdVsHandlingWorkflowStatus } from '@/lib/admin/ord-vs-handling/workflow-status';

export const ORD_VS_HANDLING_SUBJECT_KINDS = [
  'enkeltpolitiker',
  'partilinje',
  'etat',
  'regjering',
] as const;

export type OrdVsHandlingSubjectKind = (typeof ORD_VS_HANDLING_SUBJECT_KINDS)[number];

export const ORD_VS_HANDLING_VERIFIED_VOTE_POSITIONS = [
  'for',
  'mot',
  'blank',
  'ikke_tilstede',
] as const;

export type OrdVsHandlingVerifiedVotePosition =
  (typeof ORD_VS_HANDLING_VERIFIED_VOTE_POSITIONS)[number];

export const ORD_VS_HANDLING_VOTE_POSITIONS = [
  ...ORD_VS_HANDLING_VERIFIED_VOTE_POSITIONS,
  'ikke_verifisert',
] as const;

export type OrdVsHandlingVotePosition = (typeof ORD_VS_HANDLING_VOTE_POSITIONS)[number];

export const ORD_VS_HANDLING_COUNTERPART_MODES = ['both_sides', 'missing_documents'] as const;

export type OrdVsHandlingCounterpartMode = (typeof ORD_VS_HANDLING_COUNTERPART_MODES)[number];

/** Redaksjonelt skjema — lagres kun som utkast. */
export type OrdVsHandlingFormPayload = {
  workingTitle: string;
  subject: {
    kind: OrdVsHandlingSubjectKind;
    actorName: string;
    partyCode?: string | null;
    actorId?: string | null;
  };
  statement: {
    date: string;
    summary: string;
    primarySourceUrl: string;
  };
  stortingetVote: {
    issueId: string;
    date: string;
    position: OrdVsHandlingVotePosition;
    primarySourceUrl: string;
    voteNote?: string | null;
  };
  alternativeProposal: {
    checked: boolean;
    reference: string | null;
    rationale: string | null;
  };
  counterpart: {
    mode: OrdVsHandlingCounterpartMode;
    oppositionView: string | null;
    governmentView: string | null;
    missingNote: string | null;
  };
  articleMarkdown?: string | null;
};

export type OrdVsHandlingDraftSource = 'manuel' | 'n8n';

export type OrdVsHandlingDraftRow = {
  id: string;
  workflowStatus: OrdVsHandlingWorkflowStatus;
  workingTitle: string;
  formPayload: OrdVsHandlingFormPayload;
  internalFactReceipt: Record<string, unknown>;
  cmsPostId: string | null;
  cmsSlug: string | null;
  ingestFingerprint: string | null;
  rejectionReason: string | null;
  source: OrdVsHandlingDraftSource;
  updatedAt: string;
  createdAt: string;
};

export type OrdVsHandlingValidationIssue = {
  field: string;
  message: string;
  severity: 'error' | 'warning';
};

export type OrdVsHandlingValidationResult = {
  ok: boolean;
  issues: OrdVsHandlingValidationIssue[];
  textFlags: {
    relativeTime: string[];
    motiveWords: string[];
  };
};