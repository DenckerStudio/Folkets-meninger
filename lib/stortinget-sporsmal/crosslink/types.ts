export type SporsmalCrosslinkRow = {
  id: string;
  title: string;
  status: string | null;
  sporsmalType: string;
  datertDato: string | null;
  besvartDato: string | null;
  sporsmalFraId: string | null;
  sporsmalFraNavn: string | null;
  sporsmalTilId: string | null;
  sporsmalTilNavn: string | null;
  besvartAvId: string | null;
  besvartAvNavn: string | null;
  relatedIssueIds: string[];
  emner: string[];
};

export type IssueCrosslinkContext = {
  issueId: string;
  emner: string[];
};

export type SporsmalIssueLink = {
  sporsmalId: string;
  issueId: string;
  via: 'related_issue_ids' | 'emner' | 'both';
  relevanceScore: number;
};

export type RelatedSporsmalForIssue = {
  sporsmal: SporsmalCrosslinkRow;
  relevanceScore: number;
  via: SporsmalIssueLink['via'];
};

export type OrdVsHandlingRow = {
  temaLabel: string;
  sporsmalId: string;
  sporsmalTitle: string;
  issueId: string;
  issueTitle: string;
  representantVote: 'for' | 'mot' | 'ikke_tilstede';
  voteringTema: string;
};