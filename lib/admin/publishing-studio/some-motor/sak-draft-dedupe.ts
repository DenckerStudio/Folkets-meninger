import 'server-only';

import { listActiveSomeDraftMilestonesForSak } from '@/lib/admin/publishing-studio/service';
import {
  buildSakGenerationFingerprint,
  shouldAllowSakDraftForMilestone,
} from '@/lib/admin/publishing-studio/some-motor/sak-milestone';
import type { SomeMotorCandidate } from '@/lib/admin/publishing-studio/some-motor/types';

export async function checkSakDraftDedupForChannel(args: {
  candidate: SomeMotorCandidate;
  channel: string;
  sakMilestone: string;
}): Promise<
  | { allow: true; generationFingerprint: string }
  | { allow: false; generationFingerprint: string; detail: string; tableMissing?: boolean }
> {
  const issueId = args.candidate.issueId?.trim();
  if (!issueId) {
    return {
      allow: true,
      generationFingerprint: `${args.candidate.fingerprint}:${args.channel}`,
    };
  }

  const generationFingerprint = buildSakGenerationFingerprint(
    issueId,
    args.sakMilestone,
    args.channel,
  );

  const loaded = await listActiveSomeDraftMilestonesForSak(args.channel, issueId);
  if (loaded.tableMissing) {
    return {
      allow: false,
      generationFingerprint,
      detail: 'Tabellen publishing_some_drafts mangler.',
      tableMissing: true,
    };
  }

  const exact = loaded.entries.some((e) => e.generationFingerprint === generationFingerprint);
  if (exact) {
    return {
      allow: false,
      generationFingerprint,
      detail: 'Identisk utkast (samme kanal og milepæl) finnes allerede.',
    };
  }

  const decision = shouldAllowSakDraftForMilestone({
    newMilestone: args.sakMilestone,
    existingMilestones: loaded.milestones,
  });

  if (!decision.allow) {
    return {
      allow: false,
      generationFingerprint,
      detail: decision.detail,
    };
  }

  return { allow: true, generationFingerprint };
}