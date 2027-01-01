import { isPollVotingOpen } from '@/lib/polls/format';
import { isShareablePoll } from '@/lib/polls/share';
import type { PollRecord } from '@/lib/polls/types';

/** Four publicly inspected legacy polls and their linked dedicated research themes.
 * Exact IDs only: never apply a legacy label to newly published or unrelated polls.
 * No record rewrite, verification claim, or vote/result policy changes.
 */
const HISTORICAL_POLL_THEMES = {
  '6d4823b8-4bcb-444e-abbc-486caa8d2198': {
    themeId: 'ad324fe5-a256-40fd-8cc7-a6cc0e37e367',
    title: 'Pensjonsalder og pensjonsreform',
  },
  '8ba3c2cd-7ab6-43f2-a6d3-8471c52e3e36': {
    themeId: 'b6e34015-5e6f-409a-980c-cdfc97e7a4d0',
    title: 'Effekter av formuesskatt på kapitalflukt',
  },
  '52d3b8b0-4d30-4a0e-82cb-4a26b7260cc9': {
    themeId: '34a32f8c-1d41-4bd0-950f-ba5b4f71d889',
    title: 'Statlig støtte til næringslivet',
  },
  '91c52871-6da9-435e-8ecd-b2fdb53ab872': {
    themeId: '02b26a05-70ab-4286-abcd-4638e1dbd3ca',
    title: 'Ressursmangel og beredskap i politiet',
  },
} as const;

export const HISTORICAL_POLL_BACKGROUND_LABEL = 'Historisk bakgrunnstekst – ikke ny faktasjekk';
export const HISTORICAL_POLL_DESCRIPTION = 'Avsluttet avstemning. Se resultat, opprinnelige kildelenker og historisk bakgrunnstekst – ikke ny faktasjekk.';
export const HISTORICAL_POLL_PREVIEW_VERSION = 'historikk1';

type EligiblePoll = Pick<PollRecord, 'id' | 'track' | 'status' | 'opensAt' | 'closesAt'>;

export function hasHistoricalPollBackground(poll: EligiblePoll): boolean {
  return Object.hasOwn(HISTORICAL_POLL_THEMES, poll.id) &&
    isShareablePoll(poll) && !isPollVotingOpen(poll);
}

export function historicalPollShareText(title: string): string {
  return `${title.trim()} – se resultatet av den avsluttede avstemningen.`;
}

/** The linked theme itself must still contain the historical opening that was
 * observed publicly. A future corrected theme at the same ID is not relabeled. */
export function getHistoricalPollTheme(issueId: string, originalText: string): { pollId: string; title: string } | null {
  if (!/^\s*Dette gjelder i dag\s*[:–—.-]/iu.test(originalText)) return null;
  for (const [pollId, theme] of Object.entries(HISTORICAL_POLL_THEMES)) {
    if (issueId === `research-topic:${theme.themeId}`) return { pollId, title: theme.title };
  }
  return null;
}
