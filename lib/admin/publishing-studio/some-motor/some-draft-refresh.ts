import type { PublishingSomeChannel } from '@/lib/admin/publishing-studio/channels';
import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';
import { composeSomeThreadWithOptionalLlm } from '@/lib/admin/publishing-studio/some-motor/compose-thread-llm';
import type { SomeDraftQualityEnvironment } from '@/lib/admin/publishing-studio/some-motor/some-draft-source-loader';
import { someDraftAllowsQualityRefreshThreadRegen } from '@/lib/admin/publishing-studio/some-motor/some-draft-auto-guard';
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

function preservedThreadParts(draft: SomeDraftRow): Array<{ partIndex: number; bodyText: string }> {
  return draft.threadParts.length > 0 ? draft.threadParts : [];
}

function preservedBodyText(
  draft: SomeDraftRow,
  threadParts: Array<{ partIndex: number; bodyText: string }>,
): string {
  return mirrorBodyTextFromThreadParts(threadParts) || draft.bodyText;
}

function appendRegenNoteToGate(
  quality_gate: Record<string, unknown>,
  note: string | null,
): Record<string, unknown> {
  if (!note) return quality_gate;
  const reasons = Array.isArray((quality_gate as { reasons?: string[] }).reasons)
    ? [...((quality_gate as { reasons: string[] }).reasons ?? [])]
    : [];
  const merged = `Trådregenerering: ${note}`;
  if (!reasons.includes(merged)) reasons.push(merged);
  return {
    ...quality_gate,
    reasons,
  };
}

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
  const regenerate =
    options.regenerateThread !== false &&
    !manualThread &&
    someDraftAllowsQualityRefreshThreadRegen(draft);

  let threadParts = preservedThreadParts(draft);
  let bodyText = preservedBodyText(draft, threadParts);
  let regenNote: string | null = null;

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
      bodyText = mirrorBodyTextFromThreadParts(threadParts);
    } else {
      threadParts = preservedThreadParts(draft);
      bodyText = preservedBodyText(draft, threadParts);
      regenNote = composed.flagReason ?? 'Kunne ikke regenerere tråd med lokal AI.';
    }
  }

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

  const quality_gate = regenNote
    ? appendRegenNoteToGate(fields.quality_gate, regenNote)
    : fields.quality_gate;

  return {
    case_key: fields.case_key,
    thread_parts: threadParts,
    quality_gate,
    body_text: bodyText,
  };
}