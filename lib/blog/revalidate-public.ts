import { revalidatePath, revalidateTag } from 'next/cache';
import { routes } from '@/lib/routes';

/** On-demand cache bust for public blog list and a single post after CMS publish/archive. */
export function revalidateBlogPublicCaches(slug: string): void {
  revalidateTag('blog');
  revalidateTag(`blog:${slug}`);
  revalidateTag('blog-admin-review');
  revalidateTag('blog-admin-review-expired');
  revalidatePath(routes.blogg);
  revalidatePath(routes.bloggPost(slug));
}