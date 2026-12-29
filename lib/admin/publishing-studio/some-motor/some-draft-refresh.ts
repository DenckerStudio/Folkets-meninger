import type { PublishingSomeChannel } from '@/lib/admin/publishing-studio/channels';
import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';
import { composeSomeThreadWithOptionalLlm } from '@/lib/admin/publishing-studio/some-motor/compose-thread-llm';
import type { SomeDraftQualityEnvironment } from '@/lib/admin/publishing-studio/some-motor/some-draft-source-loader';
import { isThreadManuallyEdited } from '@/lib/admin/publishing-studio/some-motor/thread-manual-edit';
import { mirrorBodyTextFromThreadParts } from '@/lib/admin/publishing-studio/some-motor/thread-publish-sync';
import {
  buildSomeDraftStorageQualityFieldsAsync,
  type SomeDraftQualityContext,
} from '@/lib/admin/publishing-studio/some-quality-storage';
import { isPublishingSomeChannel } from '@/lib/admin/publishing-studio/channels';

export type SomeDraftRefreshResult = {
  case_key: string | null;
  thread_parts: Array<{ partIndex: number; bodyText: string }>;
  quality_gate: Record<string, unknown>;
  body_text: string;
};

export async function rebuildSomeDraftQualityFields(
  draft: SomeDraftRow,
  context: SomeDraftQualityContext,
  options: {
    environment: SomeDraftQualityEnvironment;
    regenerateThread?: boolean;
    fetchImpl?: typeof fetch;
  },
): Promise<SomeDraftRefreshResult | null> {
  if (!isPublishingSomeChannel(draft.channel)) return null;

  const corpus = await options.environment.loadSourceCorpus(draft);
  const manualThread = isThreadManuallyEdited(draft.internalFactReceipt);
  const regenerate = options.regenerateThread !== false && !manualThread;

  let threadParts = draft.threadParts;
  if (regenerate && corpus.trim().length > 0) {
    const composed = await composeSomeThreadWithOptionalLlm({
      channel: draft.channel as PublishingSomeChannel,
      corpus,
      linkUrl: draft.linkUrl,
      hashtags: draft.hashtags,
      generationFingerprint: draft.generationFingerprint,
      internalFactReceipt: draft.internalFactReceipt,
      relatedTitle: draft.relatedTitle,
      lead: undefined,
    });
    if (composed.ok && composed.parts.length >= 2) {
      threadParts = composed.parts;
    } else if (!manualThread) {
      threadParts = [];
    }
  }

  const bodyText = manualThread
    ? mirrorBodyTextFromThreadParts(threadParts) || draft.bodyText
    : mirrorBodyTextFromThreadParts(threadParts);

  const fields = await buildSomeDraftStorageQualityFieldsAsync({
    channel: draft.channel,
    bodyText,
    linkUrl: draft.linkUrl,
    hashtags: draft.hashtags,
    threadParts,
    relatedKind: draft.relatedKind,
    relatedId: draft.relatedId,
    relatedTitle: draft.relatedTitle,
    generationFingerprint: draft.generationFingerprint,
    internalFactReceipt: draft.internalFactReceipt,
    sourceCorpus: corpus,
    context,
    draftForCanonical: draft,
    fetchImpl: options.fetchImpl,
  });

  return {
    case_key: fields.case_key,
    thread_parts: fields.thread_parts,
    quality_gate: fields.quality_gate,
    body_text: bodyText,
  };
}