import { maxActivityIso, parseActivityIso } from '@/lib/freshness/time';

/**
 * Kun direkte koblinger for unntak 1 — ingen kategori- eller signal-peer-treff.
 */
export function buildRelatedNewItemAtFromDirectLinks(input: {
  nowMs: number;
  recentDays: number;
  ownVoteringMs: number | null;
  hearingEventIsos: string[];
  signalPublishedIsos: string[];
  clusterPeerCreatedIsos: string[];
}): string | null {
  const cutoffMs = input.nowMs - input.recentDays * 86_400_000;
  const candidates: string[] = [];

  if (input.ownVoteringMs != null && input.ownVoteringMs >= cutoffMs) {
    candidates.push(new Date(input.ownVoteringMs).toISOString());
  }

  for (const iso of input.hearingEventIsos) {
    const ms = parseActivityIso(iso);
    if (ms != null && ms >= cutoffMs) candidates.push(iso);
  }

  for (const iso of input.signalPublishedIsos) {
    const ms = parseActivityIso(iso);
    if (ms != null && ms >= cutoffMs) candidates.push(iso);
  }

  for (const iso of input.clusterPeerCreatedIsos) {
    const ms = parseActivityIso(iso);
    if (ms != null && ms >= cutoffMs) candidates.push(iso);
  }

  return maxActivityIso(candidates);
}