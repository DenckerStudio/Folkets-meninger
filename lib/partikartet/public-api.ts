export const PARTIKARTET_PUBLIC_IP_LIMIT = 24;
export const PARTIKARTET_PUBLIC_IP_WINDOW_MS = 60_000;

export function partikartetPublicRateLimitKey(ip: string): string {
  const normalized = ip.trim() || 'unknown';
  return `partikartet-public:ip:${normalized}`;
}