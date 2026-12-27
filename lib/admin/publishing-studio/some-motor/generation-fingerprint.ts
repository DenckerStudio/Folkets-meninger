import { buildSakGenerationFingerprint } from '@/lib/admin/publishing-studio/some-motor/sak-milestone';
import type { SomeMotorCandidate } from '@/lib/admin/publishing-studio/some-motor/types';

/** Milepæl brukt ved sak-dedup; blogger uten issueId får null. */
export function resolveSomeMotorSakMilestone(candidate: SomeMotorCandidate): string | null {
  return candidate.sakMilestone ?? (candidate.issueId?.trim() ? 'interest' : null);
}

/**
 * Generasjonsfingeravtrykk per kanal. Blogger bruker alltid `blog:<slug>:<channel>` selv om
 * korpus er beriket med tilknyttet stortingssak.
 */
export function blogChannelGenerationFingerprint(
  candidate: Pick<SomeMotorCandidate, 'fingerprint'>,
  channel: string,
): string {
  return `${candidate.fingerprint}:${channel}`;
}

export function plannedSakChannelGenerationFingerprint(args: {
  issueId: string;
  sakMilestone: string;
  channel: string;
}): string {
  return buildSakGenerationFingerprint(args.issueId, args.sakMilestone, args.channel);
}

/** Synkron del av run.ts — velger blog- vs sak-fingeravtrykk før DB-dedup. */
export function resolveBlogSafeChannelFingerprint(
  candidate: SomeMotorCandidate,
  channel: string,
): { usesSakDedup: boolean; generationFingerprint: string; sakMilestone: string | null } {
  const sakMilestone = resolveSomeMotorSakMilestone(candidate);
  const issueId = candidate.issueId?.trim();
  if (issueId && sakMilestone && candidate.autoSourceKind !== 'blog') {
    return {
      usesSakDedup: true,
      sakMilestone,
      generationFingerprint: plannedSakChannelGenerationFingerprint({
        issueId,
        sakMilestone,
        channel,
      }),
    };
  }
  return {
    usesSakDedup: false,
    sakMilestone,
    generationFingerprint: blogChannelGenerationFingerprint(candidate, channel),
  };
}