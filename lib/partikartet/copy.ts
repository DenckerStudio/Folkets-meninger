import type { PartyBloc } from '@/lib/partikartet/party-pair-agreement';

const PARTY_BLOC_LABEL_NB: Record<PartyBloc, string> = {
  venstre: 'Venstre',
  senter: 'Senter',
  hoyre: 'Høyre',
};

export function partyBlocLabelNb(bloc: PartyBloc): string {
  return PARTY_BLOC_LABEL_NB[bloc];
}

export function formatSakCountNb(count: number): string {
  return count === 1 ? '1 sak' : `${count} saker`;
}

export function formatVoteringCountNb(count: number): string {
  return count === 1 ? '1 votering' : `${count} voteringer`;
}

export function formatComparableVoteringerNb(count: number): string {
  return count === 1 ? '1 sammenlignbar votering' : `${count} sammenlignbare voteringer`;
}

export function formatComparableVoteringerIntroNb(comparable: number, issuesScanned: number): string {
  return `Basert på ${formatComparableVoteringerNb(comparable)} fra ${formatSakCountNb(issuesScanned)}.`;
}