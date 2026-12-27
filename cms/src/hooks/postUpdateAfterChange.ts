import type { CollectionAfterChangeHook } from 'payload';

async function latestVisibleUpdateDate(
  payload: Parameters<CollectionAfterChangeHook>[0]['req']['payload'],
  postId: string | number,
): Promise<string | null> {
  const found = await payload.find({
    collection: 'post-updates',
    where: {
      and: [
        { post: { equals: postId } },
        { _status: { equals: 'published' } },
        { visibility: { equals: 'visible' } },
      ],
    },
    sort: '-updateDate',
    limit: 1,
    depth: 0,
    overrideAccess: true,
    pagination: false,
  });
  const row = found.docs[0] as { updateDate?: string } | undefined;
  return row?.updateDate ?? null;
}

/** Holder `posts.updatedAtDisplay` i sync med synlige oppdateringer — uten å endre brødtekst eller publiseringstid. */
export const postUpdateAfterChange: CollectionAfterChangeHook = async ({ doc, req }) => {
  const row = doc as { post?: string | number | { id?: string | number }; id?: string | number };
  const postRef = row.post;
  const postId =
    typeof postRef === 'object' && postRef?.id != null
      ? postRef.id
      : typeof postRef === 'string' || typeof postRef === 'number'
        ? postRef
        : null;
  if (postId == null) return doc;

  try {
    const display = await latestVisibleUpdateDate(req.payload, postId);
    if (display) {
      await req.payload.update({
        collection: 'posts',
        id: postId,
        depth: 0,
        overrideAccess: true,
        data: { updatedAtDisplay: display },
      });
    }
  } catch (error) {
    req.payload.logger.error({ msg: 'postUpdateAfterChange failed', error });
  }

  return doc;
};