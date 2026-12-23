export const PUBLIC_VOTE_STATS_IP_LIMIT = 120;
export const PUBLIC_VOTE_STATS_IP_WINDOW_MS = 60_000;

export const PUBLIC_RESEARCH_TOPICS_IP_LIMIT = 90;
export const PUBLIC_RESEARCH_TOPICS_IP_WINDOW_MS = 60_000;

export function publicVoteStatsRateLimitKey(ip: string): string {
  const normalized = ip.trim() || 'unknown';
  return `public-vote-stats:ip:${normalized}`;
}

export function publicResearchTopicsRateLimitKey(ip: string): string {
  const normalized = ip.trim() || 'unknown';
  return `public-research-topics:ip:${normalized}`;
}