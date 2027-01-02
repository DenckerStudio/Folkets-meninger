import type { createPostizDraftFromStudio } from '@/lib/admin/publishing-studio/postiz-client';
import type { createShlinkShortUrlSequential } from '@/lib/admin/publishing-studio/some-motor/short-link';
import type { payloadPatchPost } from '@/lib/cms/payload-update';
import type { createBlogDraft } from '@/lib/blog/service';

export type HurtigsporPublishDeps = {
  createDraft?: typeof createBlogDraft;
  patchPost?: typeof payloadPatchPost;
  createPostiz?: typeof createPostizDraftFromStudio;
  shortLink?: typeof createShlinkShortUrlSequential;
  editorKey?: string | null;
};

export type HurtigsporPublishResult =
  | {
      ok: true;
      cmsPostId: string;
      cmsSlug: string;
      blogPublicUrl: string;
      postiz: { x?: string; bluesky?: string };
    }
  | { ok: false; error: string };