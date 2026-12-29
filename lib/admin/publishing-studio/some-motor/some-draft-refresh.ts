import type { PublishingSomeChannel } from '@/lib/admin/publishing-studio/channels';
import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';
import { composeSomeThreadWithOptionalLlm } from '@/lib/admin/publishing-studio/some-motor/compose-thread-llm';
import { threadPartsToPrimaryBody } from '@/lib/admin/publishing-studio/some-motor/compose-thread';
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

export function resolveSourceCorpusForDraft(
  draft: SomeDraftRow,
  cmsBySlug?: ReadonlyMap<string, string>,
): string {
  const receipt = draft.internalFactReceipt ?? {};
  const fromReceipt =
    typeof receipt.sourceCorpus === 'string' ? receipt.sourceCorpus.trim() : '';
  if (fromReceipt.length > 80) return fromReceipt;
  if (draft.relatedKind === 'blog' && draft.relatedId && cmsBySlug?.has(draft.relatedId)) {
    return cmsBySlug.get(draft.relatedId) ?? draft.bodyText;
  }
  return [draft.relatedTitle, draft.bodyText].filter(Boolean).join('\n\n');
}

export async function rebuildSomeDraftQualityFields(
  draft: SomeDraftRow,
  context: SomeDraftQualityContext,
  options: {
    corpus?: string;
    regenerateThread?: boolean;
    cmsBySlug?: ReadonlyMap<string, string>;
    fetchImpl?: typeof fetch;
  } = {},
): Promise<SomeDraftRefreshResult | null> {
  if (!isPublishingSomeChannel(draft.channel)) return null;

  const corpus = options.corpus ?? resolveSourceCorpusForDraft(draft, options.cmsBySlug);
  const regenerate = options.regenerateThread !== false;

  let threadParts = draft.threadParts;
  if (regenerate && corpus.trim().length > 0) {
    const composed = await composeSomeThreadWithOptionalLlm({
      channel: draft.channel as PublishingSomeChannel,
      corpus,
      lead: draft.bodyText.trim() || undefined,
      linkUrl: draft.linkUrl,
      hashtags: draft.hashtags,
      generationFingerprint: draft.generationFingerprint,
      internalFactReceipt: draft.internalFactReceipt,
      relatedTitle: draft.relatedTitle,
    });
    if (composed.parts.length > 0) {
      threadParts = composed.parts;
    }
  }

  const bodyText = threadPartsToPrimaryBody(threadParts) || draft.bodyText;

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