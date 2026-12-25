import Link from 'next/link';
import { PageHeader } from '@/components/page-header';
import { requireAdminPage } from '@/lib/admin/gate';
import { adminHubRoutes, godkjenningHref } from '@/lib/admin/hub-routes';
import { routes } from '@/lib/routes';
import AdminStatistikkClient from './statistikk/admin-statistikk-client';
import { AdminSystemHealthCard } from './system-health-card';

export const dynamic = 'force-dynamic';

export default async function AdminHubPage() {
  await requireAdminPage(routes.admin);
  const umamiAdminUrl = process.env.UMAMI_ADMIN_URL?.trim() || null;
  const umamiShareUrl = process.env.UMAMI_SHARE_URL?.trim() || null;

  return (
    <div className="space-y-10">
      <PageHeader
        as="h1"
        title="Oversikt"
        description="Nøkkeltall, trender og det som venter på deg i admin-huben."
      />
      <AdminSystemHealthCard />
      <section
        className="rounded-xl border border-border bg-card p-5 shadow-sm"
        aria-labelledby="admin-oversikt-godkjenning"
      >
        <h2 id="admin-oversikt-godkjenning" className="text-lg font-semibold text-foreground">
          Til godkjenning
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Samlet innboks for utkast, blogg og forslag som trenger en vurdering.
        </p>
        <Link
          href={godkjenningHref()}
          className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-medium text-brand-foreground hover:opacity-90"
        >
          Åpne innboksen
        </Link>
      </section>
      <section className="space-y-4" aria-labelledby="admin-oversikt-statistikk">
        <h2 id="admin-oversikt-statistikk" className="text-lg font-semibold text-foreground">
          Statistikk
        </h2>
        <AdminStatistikkClient
          umamiAdminUrl={umamiAdminUrl}
          umamiShareUrl={umamiShareUrl}
          embedded
        />
      </section>
    </div>
  );
}