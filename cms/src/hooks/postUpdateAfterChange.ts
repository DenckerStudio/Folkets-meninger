import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload';
import { requestBlogRevalidateForSlug } from '@/lib/requestBlogRevalidate';

async function postSlugForPostId(
  payload: Parameters<CollectionAfterChangeHook>[0]['req']['payload'],
  postId: string | number,
): Promise<string | null> {
  try {
    const found = await payload.findByID({
      collection: 'posts',
      id: postId,
      depth: 0,
      overrideAccess: true,
    });
    const slug = (found as { slug?: string }).slug;
    return typeof slug === 'string' && slug.trim() ? slug.trim() : null;
  } catch {
    return null;
  }
}

function postIdFromUpdateDoc(doc: unknown): string | number | null {
  const row = doc as { post?: string | number | { id?: string | number } };
  const postRef = row.post;
  if (typeof postRef === 'object' && postRef?.id != null) return postRef.id;
  if (typeof postRef === 'string' || typeof postRef === 'number') return postRef;
  return null;
}

async function revalidatePostFromUpdateDoc(
  doc: unknown,
  req: Parameters<CollectionAfterChangeHook>[0]['req'],
): Promise<void> {
  const postId = postIdFromUpdateDoc(doc);
  if (postId == null) return;
  const slug = await postSlugForPostId(req.payload, postId);
  if (!slug) return;
  try {
    await requestBlogRevalidateForSlug(slug);
  } catch (error) {
    req.payload.logger.error({ msg: 'postUpdate revalidate failed', error, slug });
  }
}

/** Oppdateringer endrer ikke `posts`-dokumentet — kun cache på nettstedet. */
export const postUpdateAfterChange: CollectionAfterChangeHook = async ({ doc, req }) => {
  await revalidatePostFromUpdateDoc(doc, req);
  return doc;
};

export const postUpdateAfterDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
  await revalidatePostFromUpdateDoc(doc, req);
};