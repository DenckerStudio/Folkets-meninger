import { composeSomePostText, type PublishingSomeChannel } from '@/lib/admin/publishing-studio/channels';
import type { SomeThreadPart } from '@/lib/admin/publishing-studio/some-motor/quality-gates';

export function normalizeThreadParts(
  parts: Array<{ partIndex: number; bodyText: string }> | undefined | null,
): SomeThreadPart[] {
  if (!parts?.length) return [];
  return [...parts]
    .map((p, index) => ({
      partIndex: typeof p.partIndex === 'number' ? p.partIndex : index,
      bodyText: p.bodyText.replace(/\s+/g, ' ').trim(),
    }))
    .sort((a, b) => a.partIndex - b.partIndex);
}

export function mirrorBodyTextFromThreadParts(parts: SomeThreadPart[]): string {
  return normalizeThreadParts(parts)[0]?.bodyText ?? '';
}

export function resolvePublishThreadParts(input: {
  draftThreadParts: SomeThreadPart[];
  previewThreadParts?: Array<{ partIndex: number; bodyText: string }> | null;
}): SomeThreadPart[] {
  if (input.previewThreadParts?.length) {
    return normalizeThreadParts(input.previewThreadParts);
  }
  return normalizeThreadParts(input.draftThreadParts);
}

export function buildPublishChannelPlanFromDraft(input: {
  channel: PublishingSomeChannel;
  draftId: string;
  draftThreadParts: SomeThreadPart[];
  preview?: {
    body_text?: string;
    thread_parts?: Array<{ partIndex: number; bodyText: string }>;
  } | null;
  linkUrl: string | null;
  hashtags: string[];
}): {
  channel: PublishingSomeChannel;
  draftId: string;
  bodyText: string;
  threadParts: SomeThreadPart[];
  linkUrl: string | null;
  hashtags: string[];
} {
  const threadParts = resolvePublishThreadParts({
    draftThreadParts: input.draftThreadParts,
    previewThreadParts: input.preview?.thread_parts,
  });
  const bodyText = mirrorBodyTextFromThreadParts(threadParts);
  return {
    channel: input.channel,
    draftId: input.draftId,
    bodyText,
    threadParts,
    linkUrl: input.linkUrl,
    hashtags: input.hashtags,
  };
}

export function buildComposedPublishTexts(plan: {
  channel: PublishingSomeChannel;
  threadParts: SomeThreadPart[];
  bodyText: string;
  linkUrl: string | null;
  hashtags: string[];
}): string[] {
  const parts =
    plan.threadParts.length >= 2
      ? plan.threadParts
      : [{ partIndex: 0, bodyText: plan.bodyText }];
  return parts.map((part, index) =>
    composeSomePostText({
      body: part.bodyText,
      linkUrl: index === parts.length - 1 ? plan.linkUrl : null,
      hashtags: index === parts.length - 1 ? plan.hashtags : [],
    }),
  );
}