import { notFound } from 'next/navigation';
import { BlogPostLiveUpdates } from '@/components/blog/blog-post-live-updates';
import { BLOG_POST_UPDATES_E2E_FIXTURE } from '@/lib/blog/post-update-e2e-fixture';

export const dynamic = 'force-dynamic';

export default function BlogPostUpdatesE2ePage() {
  if (process.env.FM_BLOG_UPDATES_E2E_PAGE !== '1') {
    notFound();
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-16">
      <h1 className="text-xl font-semibold text-foreground">Bloggoppdateringer (e2e)</h1>
      <div data-testid="blog-updates-e2e-body" className="mt-6">
        <BlogPostLiveUpdates updates={BLOG_POST_UPDATES_E2E_FIXTURE.visible} />
      </div>
      <p className="sr-only" data-testid="blog-updates-e2e-draft-marker">
        {BLOG_POST_UPDATES_E2E_FIXTURE.includesDraftNote}
      </p>
    </main>
  );
}