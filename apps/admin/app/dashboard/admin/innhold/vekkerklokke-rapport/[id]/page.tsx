import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdminPage } from '@/lib/admin/gate';
import { getWakeupReportDraftForAdmin } from '@/lib/admin/wakeup-reports/service';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { PageHeader } from '@/components/page-header';
import { AdminBackLink } from '@/admin-components/admin-app-shell';

export const dynamic = 'force-dynamic';

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function AdminWakeupReportDetailPage({ params }: PageProps) {
  await requireAdminPage(adminHubRoutes.innhold.vekkerklokkeRapporter);
  const { id } = await params;
  const { row, tableMissing } = await getWakeupReportDraftForAdmin(id.trim());
  if (tableMissing) {
    return (
      <p className="text-sm text-muted-foreground" lang="nb-NO">
        Tabellen for rapportutkast er ikke tilgjengelig ennå.
      </p>
    );
  }
  if (!row) notFound();

  return (
    <div className="space-y-8" lang="nb-NO">
      <AdminBackLink />
      <PageHeader
        as="h2"
        title={row.tema}
        description="Rapportutkast til manuell vurdering. Det finnes ingen sendeknapp — Mathias sender selv til Stortinget."
      />

      <div className="rounded-xl border border-border bg-card p-4 text-sm leading-relaxed text-foreground shadow-sm">
        <h3 className="text-base font-semibold">Standpunkt</h3>
        <p className="mt-2">{row.standpunkt ?? '—'}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-4 text-sm shadow-sm">
          <h3 className="text-base font-semibold">Omfang</h3>
          <dl className="mt-3 space-y-2">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Kommentarer</dt>
              <dd className="font-mono tabular-nums">
                {row.omfang.antall_kommentarer ?? '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Poeng</dt>
              <dd className="font-mono tabular-nums">{row.omfang.poeng ?? '—'}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Tråder</dt>
              <dd className="font-mono tabular-nums">{row.omfang.antall_trader ?? '—'}</dd>
            </div>
          </dl>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 text-sm shadow-sm">
          <h3 className="text-base font-semibold">Seriøsitet</h3>
          <p className="mt-3 text-2xl font-semibold tabular-nums">
            {row.seriousnessScore != null ? `${row.seriousnessScore}/100` : '—'}
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-xl border border-border bg-card p-4 text-sm leading-relaxed shadow-sm">
          <h3 className="text-base font-semibold">Argumenter for</h3>
          {row.argumenterFor.length === 0 ? (
            <p className="mt-2 text-muted-foreground">Ingen registrert</p>
          ) : (
            <ul className="mt-3 list-disc space-y-2 pl-5">
              {row.argumenterFor.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          )}
        </section>
        <section className="rounded-xl border border-border bg-card p-4 text-sm leading-relaxed shadow-sm">
          <h3 className="text-base font-semibold">Argumenter mot</h3>
          {row.argumenterMot.length === 0 ? (
            <p className="mt-2 text-muted-foreground">Ingen registrert</p>
          ) : (
            <ul className="mt-3 list-disc space-y-2 pl-5">
              {row.argumenterMot.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {row.lovhenvisning ? (
        <LovSection lov={row.lovhenvisning} />
      ) : (
        <p className="text-sm text-muted-foreground">Lov eller regelverk er ikke identifisert ennå.</p>
      )}

      {row.finnesHoringSakAvstemning ? (
        <div className="rounded-xl border border-border bg-card p-4 text-sm shadow-sm">
          <h3 className="text-base font-semibold">Eksisterende sak, høring eller avstemning</h3>
          <p className="mt-2">
            {row.finnesHoringSakAvstemning.finnes
              ? 'Fant treff (se liste)'
              : 'Ingen treff funnet i søket'}
          </p>
          {row.finnesHoringSakAvstemning.treff.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {row.finnesHoringSakAvstemning.treff.map((treff) => (
                <li key={`${treff.type}-${treff.id}`}>
                  <a
                    href={treff.url}
                    className="min-h-11 inline-flex items-center text-brand hover:underline"
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    {treff.type}: {treff.id}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {row.etikett ? (
        <p className="text-sm text-muted-foreground">{row.etikett}</p>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <a
          href={`/api/admin/wakeup-reports/${encodeURIComponent(row.id)}/pdf`}
          className="inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-sm font-medium hover:bg-muted"
          data-testid="wakeup-download-pdf"
        >
          Last ned PDF (Gotenberg)
        </a>
        <Link
          href={row.topicHref}
          className="inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-sm font-medium hover:bg-muted"
        >
          Åpne research-tema
        </Link>
        <Link
          href={adminHubRoutes.innhold.vekkerklokkeRapporter}
          className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline"
        >
          ← Tilbake til liste
        </Link>
      </div>
    </div>
  );
}

function LovSection(props: { lov: { tekst: string; usikker: boolean } }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 text-sm leading-relaxed shadow-sm">
      <h3 className="text-base font-semibold">Lov eller regelverk</h3>
      <p className="mt-2">{props.lov.tekst}</p>
      {props.lov.usikker ? (
        <p className="mt-2 text-muted-foreground">Henvisningen er usikker og bør dobbeltsjekkes.</p>
      ) : null}
    </div>
  );
}