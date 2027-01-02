/** Presentation only. Never infer an argument, case status or evidence from prose.
 * Split only the complete published canonical claim format, with both explicit sides.
 * Fallback preserves the whole published summary (including historical warning elsewhere). */
const STATUSES = 'Sakens omfang|Gjeldende regel|Forslag|Komitéinnstilling|Vedtak|Avvist forslag|Stilt spørsmål|Svar på spørsmål|Medieomtale';
const PUBLISHED_CLAIM = new RegExp(`^(?:(Argument for|Argument mot) – )?(${STATUSES}): (.{12,}) \\(Kilde: (.{2,})\\)\\.$`, 'u');

export function readPublishedPollClaim(paragraph: string): { status: string; statement: string; attribution: string } | null {
  const match = PUBLISHED_CLAIM.exec(paragraph);
  return match ? { status: match[2], statement: match[3], attribution: match[4] } : null;
}

export type PollJourneyBackground = {
  overview: string[];
  forArguments: string[];
  againstArguments: string[];
  hasArguments: boolean;
};

export function presentPollJourneyBackground(summary: string, historical = false): PollJourneyBackground {
  const safeFallback = { overview: summary.trim() ? [summary] : [], forArguments: [], againstArguments: [], hasArguments: false };
  if (historical || !summary.trim()) return safeFallback;
  const parts = summary.trim().split(/\r?\n\s*\r?\n/u);
  const matches = parts.map(part => PUBLISHED_CLAIM.exec(part));
  if (matches.some(match => !match)) return safeFallback;
  const overview: string[] = [], forArguments: string[] = [], againstArguments: string[] = [];
  for (let index = 0; index < parts.length; index++) {
    const part = parts[index], role = matches[index]?.[1];
    // Remove only the explicit repeated role heading; keep status, claim and source attribution intact.
    if (role === 'Argument for') forArguments.push(part.slice('Argument for – '.length));
    else if (role === 'Argument mot') againstArguments.push(part.slice('Argument mot – '.length));
    else overview.push(part);
  }
  // Without background and both sides, keep the original prose instead of manufacturing balance.
  if (!overview.length || !forArguments.length || !againstArguments.length) return safeFallback;
  return { overview, forArguments, againstArguments, hasArguments: true };
}

export const POLL_JOURNEY_ANCHORS = {
  overview: 'avstemning-bakgrunn',
  arguments: 'avstemning-argumenter',
  knowledge: 'avstemning-kunnskap',
  ballot: 'avstemning-stemme-resultat',
} as const;

export type PollJourneyLink = { id: string; label: string; href: string };

export function pollJourneyLinks(input: { hasBackground: boolean; hasArguments: boolean; hasKnowledge: boolean; votingOpen: boolean }): PollJourneyLink[] {
  const link = (id: string, label: string) => ({ id, label, href: '#' + id });
  return [
    ...(input.hasBackground ? [link(POLL_JOURNEY_ANCHORS.overview, 'Oversikt')] : []),
    ...(input.hasArguments ? [link(POLL_JOURNEY_ANCHORS.arguments, 'Argumenter')] : []),
    ...(input.hasKnowledge ? [link(POLL_JOURNEY_ANCHORS.knowledge, 'Kunnskapstest')] : []),
    link(POLL_JOURNEY_ANCHORS.ballot, input.votingOpen ? 'Stem' : 'Resultat'),
  ];
}
