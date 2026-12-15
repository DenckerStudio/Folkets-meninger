import Link from 'next/link';
import { requireAdminPage } from '@/lib/admin/gate';
import { listWakeupReportDraftsForAdmin } from '@/lib/admin/wakeup-reports/service';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { PageHeader } from '@/components/page-header';
import { AdminBackLink } from '@/admin-components/admin-app-shell';

export const dynamic = 'force-dynamic';

export default async function AdminWakeupReportsPage() {
  await requireAdminPage(adminHubRoutes.innhold.vekkerklokkeRapporter);
  const { rows, tableMissing } = await listWakeupReportDraftsForAdmin();

  return (
    <div className="space-y-6" lang="nb-NO">
      <AdminBackLink />
      <PageHeader
        as="h2"
        title="Rapportutkast (vekkerklokke)"
        description="Utkast basert på høy enighet og stort engasjement om lov eller regel. Ingenting sendes til Stortinget automatisk."
      />

      {tableMissing ? (
        <p className="text-sm text-muted-foreground">
          Tabellen for rapportutkast er ikke tilgjengelig ennå (venter på database-migrering).
        </p>
      ) : null}

      {!tableMissing && rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Ingen rapportutkast ennå. Cron-jobben bestiller utkast fra n8n når signalene er sterke nok.
        </p>
      ) : null}

      {!tableMissing && rows.length > 0 ? (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.id} className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <h3 className="text-base font-semibold text-foreground">{row.tema}</h3>
                  <p className="text-sm text-muted-foreground">
                    {row.standpunkt ? (
                      <span className="line-clamp-2">{row.standpunkt}</span>
                    ) : (
                      <span>Venter på innhold fra arbeidsflyt</span>
                    )}
                  </p>
                  {row.seriousnessScore != null ? (
                    <p className="text-sm text-foreground">
                      Seriøsitet{' '}
                      <span className="font-mono tabular-nums">{row.seriousnessScore}</span>/100
                    </p>
                  ) : null}
                  {row.etikett ? (
                    <p className="text-sm text-muted-foreground">{row.etikett}</p>
                  ) : null}
                </div>
                <Link
                  href={row.detailHref}
                  className="inline-flex min-h-11 min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-border px-4 text-sm font-medium text-foreground hover:bg-muted"
                >
                  Åpne utkast
                </Link>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}