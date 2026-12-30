import { createPostizDraftFromStudio, isPostizPublishConfigured } from '@/lib/admin/publishing-studio/postiz-client';
import { createShlinkShortUrlSequential } from '@/lib/admin/publishing-studio/some-motor/short-link';
import { payloadPatchPost } from '@/lib/cms/payload-update';
import { getCmsEditorKey } from '@/lib/cms/payload-client';
import { createBlogDraft } from '@/lib/blog/service';
import { normalizeBlogSlug } from '@/lib/blog/slug';
import type { HurtigsporGeneratedContent } from '@/lib/admin/hurtigspor/types';
import { orchestrateHurtigsporPublish } from '@/lib/admin/hurtigspor/publish-orchestration';
import type { HurtigsporPublishDeps, HurtigsporPublishResult } from '@/lib/admin/hurtigspor/publish-types';

export type { HurtigsporPublishDeps, HurtigsporPublishResult } from '@/lib/admin/hurtigspor/publish-types';

export async function publishHurtigsporItem(params: {
  content: HurtigsporGeneratedContent;
  factReceiptText: string;
  shouldAbort?: () => Promise<boolean>;
  deps?: HurtigsporPublishDeps;
}): Promise<HurtigsporPublishResult> {
  const deps = params.deps ?? {};
  const editorKey = deps.editorKey ?? getCmsEditorKey();
  if (!editorKey) {
    return { ok: false, error: 'CMS-redigeringsnøkkel mangler.' };
  }

  return orchestrateHurtigsporPublish({
    content: params.content,
    factReceiptText: params.factReceiptText,
    editorKey,
    postizEnabled: isPostizPublishConfigured(),
    shouldAbort: params.shouldAbort,
    deps: {
      createDraft: deps.createDraft ?? createBlogDraft,
      patchPost: deps.patchPost ?? payloadPatchPost,
      createPostiz: deps.createPostiz ?? createPostizDraftFromStudio,
      shortLink: deps.shortLink ?? createShlinkShortUrlSequential,
      normalizeBlogSlug,
    },
  });
}