import Link from 'next/link';
import { AdminPersonvernOversiktBanner } from '@/components/admin/admin-personvern-oversikt-banner';
import { PageHeader } from '@/components/page-header';
import { requireAdminPage } from '@/lib/admin/gate';
import { adminHubRoutes, godkjenningHref } from '@/lib/admin/hub-routes';
import { routes } from '@/lib/routes';
export const dynamic = 'force-dynamic';

export default async function AdminHubPage() {
  await requireAdminPage(routes.admin);

  return (
    <div className="space-y-10">
      <PageHeader
        as="h1"
        title="Oversikt"
        description="Utkastkø, statistikk og snarveier — uten driftswidgets."
      />
      <AdminPersonvernOversiktBanner />
      <section
        className="rounded-xl border border-border bg-card p-5 shadow-sm"
        aria-labelledby="admin-oversikt-godkjenning"
      >
        <h2 id="admin-oversikt-godkjenning" className="text-lg font-semibold text-foreground">
          Utkastkø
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
      <section
        className="rounded-xl border border-border bg-card p-5 shadow-sm"
        aria-labelledby="admin-oversikt-statistikk"
      >
        <h2 id="admin-oversikt-statistikk" className="text-lg font-semibold text-foreground">
          Statistikk
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Plattformtall, trafikk, deling, feil og innebygde analyseverktøy (Rybbit, Umami, GlitchTip).
        </p>
        <Link
          href={adminHubRoutes.statistikk}
          className="mt-4 inline-flex min-h-11 items-center rounded-lg border border-border bg-muted/30 px-4 text-sm font-medium text-foreground hover:bg-muted/50"
        >
          Åpne statistikk
        </Link>
      </section>
      <section
        className="rounded-xl border border-border bg-card p-5 shadow-sm"
        aria-labelledby="admin-oversikt-publisering"
      >
        <h2 id="admin-oversikt-publisering" className="text-lg font-semibold text-foreground">
          Publiseringsstudio
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Samlede utkast for blogg, SoMe, nyhetsbrev, Ord vs. handling og Om Folkets Meninger.
        </p>
        <Link
          href={adminHubRoutes.innhold.publiseringsstudio}
          className="mt-4 inline-flex min-h-11 items-center rounded-lg border border-border bg-muted/30 px-4 text-sm font-medium text-foreground hover:bg-muted/50"
        >
          Åpne publiseringsstudio
        </Link>
      </section>
    </div>
  );
}