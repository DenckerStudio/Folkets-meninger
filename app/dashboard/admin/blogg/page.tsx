import { AboutBlogAdminPanels } from '@/components/admin/about-blog-admin-panels';
import { PageHeader } from '@/components/page-header';
import { requireAdminPage } from '@/lib/admin/gate';
import { ABOUT_BLOG_CATEGORY_SLUG } from '@/lib/blog/about-blog';
import { routes } from '@/lib/routes';

export const dynamic = 'force-dynamic';

export default async function AdminBloggPage() {
  await requireAdminPage(routes.adminBlogg);
  return (
    <div className="space-y-4">
      <PageHeader
        as="h2"
        title="Om Folkets Meninger"
        description="Godkjenning av utkast og forslag til innlegg om tjenesten."
      />
      <AboutBlogAdminPanels
        publicCategoryHref={`${routes.blogg}/tema/${ABOUT_BLOG_CATEGORY_SLUG}`}
      />
    </div>
  );
}