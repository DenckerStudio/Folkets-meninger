export const SAMMENLIGN_PUBLIC_IP_LIMIT = 20;
export const SAMMENLIGN_PUBLIC_IP_WINDOW_MS = 60_000;

export function sammenlignPublicRateLimitKey(ip: string): string {
  const normalized = ip.trim() || 'unknown';
  return `sammenlign-public:ip:${normalized}`;
}