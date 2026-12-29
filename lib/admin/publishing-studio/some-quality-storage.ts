import type { PublishingSomeChannel } from '@/lib/admin/publishing-studio/channels';
import { resolveSomeCaseKey } from '@/lib/admin/publishing-studio/some-motor/case-key';
import { runSomeQualityGates, type SomeThreadPart } from '@/lib/admin/publishing-studio/some-motor/quality-gates';

export function buildSomeDraftStorageQualityFields(input: {
  channel: PublishingSomeChannel;
  bodyText: string;
  linkUrl?: string | null;
  hashtags?: string[];
  threadParts?: SomeThreadPart[];
  relatedKind?: string | null;
  relatedId?: string | null;
  issueId?: string | null;
  generationFingerprint?: string | null;
  internalFactReceipt?: Record<string, unknown>;
  sourceCorpus?: string;
  duplicateCaseKeys?: ReadonlySet<string>;
  publishedCaseKeysOnChannel?: ReadonlySet<string>;
  linkReachable?: boolean | null;
}): {
  case_key: string | null;
  thread_parts: SomeThreadPart[];
  quality_gate: Record<string, unknown>;
} {
  const caseKey = resolveSomeCaseKey({
    relatedKind: input.relatedKind ?? null,
    relatedId: input.relatedId ?? null,
    issueId: input.issueId ?? null,
  });
  const threadParts = input.threadParts ?? [];
  const gate = runSomeQualityGates({
    channel: input.channel,
    bodyText: input.bodyText,
    linkUrl: input.linkUrl ?? null,
    hashtags: input.hashtags,
    threadParts,
    sourceCorpus: input.sourceCorpus,
    generationFingerprint: input.generationFingerprint ?? null,
    caseKey,
    internalFactReceipt: input.internalFactReceipt,
    duplicateCaseKeys: input.duplicateCaseKeys,
    publishedCaseKeysOnChannel: input.publishedCaseKeysOnChannel,
    linkReachable: input.linkReachable,
  });
  return {
    case_key: caseKey,
    thread_parts: threadParts,
    quality_gate: gate,
  };
}