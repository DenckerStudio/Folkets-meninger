import type { FolkVoteCounts } from '@/lib/alignment/types';
import { folkVoteTotal, publicFolkPercents } from '@/lib/public-aggregate/folk-public-output';
import { publicAggregateMeetsThreshold } from '@/lib/public-aggregate/threshold';
import { ISSUE_STANCE_LABELS, type IssueStance } from '@/lib/stances/types';

export function describeUserStanceInFolket(args: {
  stance: IssueStance;
  folk: FolkVoteCounts;
}): { headline: string; detail: string | null } {
  const label = ISSUE_STANCE_LABELS[args.stance];
  const total = folkVoteTotal(args.folk);
  if (!publicAggregateMeetsThreshold(total)) {
    return {
      headline: `Du er ${label.toLowerCase()}.`,
      detail: 'Når minst fem har registrert holdning, viser vi hvordan du ligger an mot andre.',
    };
  }
  const { folkForPercent, folkAgainstPercent } = publicFolkPercents(args.folk, total);
  if (args.stance === 'enig') {
    return {
      headline: `Du er enig — ${folkForPercent} % av de som har tatt stilling er enige.`,
      detail:
        folkForPercent >= 50
          ? 'Du er i flertall blant de som har markert holdning.'
          : 'Flere som har markert holdning er uenige enn enige.',
    };
  }
  if (args.stance === 'uenig') {
    return {
      headline: `Du er uenig — ${folkAgainstPercent} % av de som har tatt stilling er uenige.`,
      detail:
        folkAgainstPercent >= 50
          ? 'Du er i flertall blant de som har markert holdning.'
          : 'Flere som har markert holdning er enige enn uenige.',
    };
  }
  return {
    headline: `Du er ikke interessert i denne saken.`,
    detail: `${folkForPercent} % enige og ${folkAgainstPercent} % uenige blant de som har tatt stilling.`,
  };
}