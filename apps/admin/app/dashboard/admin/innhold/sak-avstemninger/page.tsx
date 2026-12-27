import { requireAdminPage } from '@/lib/admin/gate';
import { listAdminSakPollIndex } from '@/lib/admin/sak-poll-index';
import { PageHeader } from '@/components/page-header';
import { AdminBackLink } from '@/admin-components/admin-app-shell';
import { AdminSakPollSearchForm } from '@/components/admin/admin-sak-poll-search-form';
import { AdminSakPollIndexTable } from '@/components/admin/admin-sak-poll-index-table';
import { routes } from '@/lib/routes';

export const dynamic = 'force-dynamic';

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminSakPollIndexPage({ searchParams }: PageProps) {
  await requireAdminPage(routes.adminSak);
  const params = await searchParams;
  const rawQ = params.q;
  const q = typeof rawQ === 'string' ? rawQ.trim() : '';

  const rows = await listAdminSakPollIndex(q || undefined);
  const serviceConfigured = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());

  return (
    <div className="space-y-6" lang="nb-NO">
      <AdminBackLink />
      <PageHeader
        as="h2"
        title="Sak-avstemninger"
        description="Søk på saks-id eller tittel og administrer Nei / Blank / Ja-avstemninger knyttet til Stortingssaker."
      />

      <AdminSakPollSearchForm initialQuery={q} />

      {!serviceConfigured ? (
        <p className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
          Tjenestenøkkel mangler lokalt — listen er tom i dev uten SUPABASE_SERVICE_ROLE_KEY.
        </p>
      ) : null}

      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {q
            ? `Ingen treff for «${q}». Prøv saks-id eller del av tittel.`
            : 'Ingen Stortinget-avstemninger funnet ennå.'}
        </p>
      ) : (
        <AdminSakPollIndexTable rows={rows} />
      )}
    </div>
  );
}