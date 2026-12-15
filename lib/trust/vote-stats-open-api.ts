import { GOVERNMENT_STATS_MIN_VOTES, PUBLIC_STATS_DISCLAIMER } from '@/lib/government-stats/snapshot';

/** Path to the public vote-stats JSON API (GET only). */
export const VOTE_STATS_API_PATH = '/api/public/vote-stats';

export const VOTE_STATS_DEFAULT_LIMIT = 50;
export const VOTE_STATS_MAX_LIMIT = 200;

export const VOTE_STATS_MIN_VOTES_THRESHOLD = GOVERNMENT_STATS_MIN_VOTES;

export const VOTE_STATS_REVALIDATE_SECONDS = 3600;

/** Same text as returned in the `disclaimer` field on API responses. */
export const VOTE_STATS_API_DISCLAIMER = PUBLIC_STATS_DISCLAIMER;

export const VOTE_STATS_REPRESENTATIVITY_NOTE =
  'Stemmene kommer fra brukere som selv har valgt å delta på Folkets Meninger. Tallene er ikke et representativt utvalg av befolkningen og er ingen offisiell meningsmåling.';

/** Full license title (NLOD 2.0). */
export const VOTE_STATS_LICENSE_NAME = 'Norsk lisens for offentlige data (NLOD) 2.0';

export const VOTE_STATS_LICENSE_URL = 'https://data.norge.no/nlod/no/2.0';

/** Required attribution when reusing open vote-stats data. */
export const VOTE_STATS_LICENSE_ATTRIBUTION = 'Folkets Meninger';

/** Short identifier for the X-License response header. */
export const VOTE_STATS_LICENSE_IDENTIFIER = 'NLOD-2.0';

export const VOTE_STATS_LICENSE_LINK_HEADER =
  `<${VOTE_STATS_LICENSE_URL}>; rel="license"` as const;

/** License block included on all public vote-stats JSON responses. */
export const VOTE_STATS_LICENSE_JSON = {
  identifier: VOTE_STATS_LICENSE_IDENTIFIER,
  name: VOTE_STATS_LICENSE_NAME,
  url: VOTE_STATS_LICENSE_URL,
  attribution: VOTE_STATS_LICENSE_ATTRIBUTION,
} as const;

export function voteStatsOpenApiResponseHeaders(): Readonly<Record<string, string>> {
  return {
    Link: VOTE_STATS_LICENSE_LINK_HEADER,
    'X-License': VOTE_STATS_LICENSE_IDENTIFIER,
  };
}

/** Example JSON for documentation only — not live data. */
export const VOTE_STATS_EXAMPLE_LIST_RESPONSE = {
  generatedAt: '2026-12-14T12:00:00.000Z',
  minVotesThreshold: 5,
  disclaimer: PUBLIC_STATS_DISCLAIMER,
  license: VOTE_STATS_LICENSE_JSON,
  issues: [
    {
      stortingetIssueId: '000000',
      title: 'Eksempelsak (fiktiv)',
      status: 'behandlet',
      for: 42,
      against: 30,
      abstain: 8,
      total: 80,
      sufficientData: true,
      stortingetUrl: 'https://www.stortinget.no/no/Saker-og-publikasjoner/Saker/?id=000000',
      sakPageUrl: 'https://www.folkets-meninger.no/dashboard/sak/000000',
      updatedAt: '2026-12-14T12:00:00.000Z',
    },
  ],
} as const;

export const VOTE_STATS_EXAMPLE_INSUFFICIENT_RESPONSE = {
  stortinget_issue_id: '000001',
  sufficient_data: false,
  min_votes_threshold: 5,
  message: 'Utilstrekkelig datagrunnlag',
  disclaimer: PUBLIC_STATS_DISCLAIMER,
  generated_at: '2026-12-14T12:00:00.000Z',
  license: VOTE_STATS_LICENSE_JSON,
} as const;