'use client';

import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ListChecks, Loader2 } from 'lucide-react';
import { PublicSiteLink } from '@/components/admin/public-site-link';
import { EmptyState } from '@/components/dashboard/empty-state';
import { FilterTokenBar } from '@/components/ui/filter-token-bar';
import { Button } from '@/components/ui/button';
import { PARTY_LABELS } from '@/lib/stortinget-votering-rag';
import { routes } from '@/lib/routes';
import { formatDate } from '@/lib/format/date';
import { cn } from '@/lib/utils';
import type {
  ValgomatPartyPositionAdminListItem,
  ValgomatPartyPositionAdminListResponse,
} from '@/lib/valgomat/party-positions/admin-service';
import type { ValgomatPartyPositionStatusFilter } from '@/lib/valgomat/party-positions/admin-schema';
import {
  VALGOMAT_PARTY_POSITION_KILDE_TYPE_LABELS,
  VALGOMAT_PARTY_POSITION_STATUS_LABELS,
  formatValgomatKildevektLabel,
  formatValgomatPartyStandpunktLabel,
} from '@/lib/valgomat/party-positions/display-labels';

const STATUS_OPTIONS: { value: ValgomatPartyPositionStatusFilter; label: string }[] = [
  { value: 'utkast', label: VALGOMAT_PARTY_POSITION_STATUS_LABELS.utkast },
  { value: 'godkjent', label: VALGOMAT_PARTY_POSITION_STATUS_LABELS.godkjent },
  { value: 'avvist', label: VALGOMAT_PARTY_POSITION_STATUS_LABELS.avvist },
];

const PARTI_OPTIONS = Object.entries(PARTY_LABELS).map(([value, label]) => ({ value, label }));

function buildListQueryString(input: {
  status: ValgomatPartyPositionStatusFilter;
  parti_id: string;
  q: string;
}): string {
  const params = new URLSearchParams();
  params.set('status', input.status);
  if (input.parti_id.trim()) params.set('parti_id', input.parti_id.trim());
  if (input.q.trim()) params.set('q', input.q.trim());
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

function konfidensLabel(value: number): string {
  return `${Math.round(value * 100)} %`;
}

function PositionActions({
  row,
  pendingId,
  onAction,
}: {
  row: ValgomatPartyPositionAdminListItem;
  pendingId: string | null;
  onAction: (id: string, action: 'godkjenn' | 'avvis' | 'tilbakestill_utkast') => void;
}) {
  const busy = pendingId === row.id;

  if (row.status === 'utkast') {
    return (
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          className="min-h-11"
          disabled={busy}
          onClick={() => onAction(row.id, 'godkjenn')}
        >
          Godkjenn
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="min-h-11"
          disabled={busy}
          onClick={() => onAction(row.id, 'avvis')}
        >
          Avvis
        </Button>
      </div>
    );
  }

  return (
    <Button
      type="button"
      size="sm"
      variant="secondary"
      className="min-h-11"
      disabled={busy}
      onClick={() => onAction(row.id, 'tilbakestill_utkast')}
    >
      Tilbake til utkast
    </Button>
  );
}

function PositionCard({
  row,
  pendingId,
  onAction,
}: {
  row: ValgomatPartyPositionAdminListItem;
  pendingId: string | null;
  onAction: (id: string, action: 'godkjenn' | 'avvis' | 'tilbakestill_utkast') => void;
}) {
  const sakLabel = row.issue_title?.trim() || `Sak ${row.stortinget_issue_id}`;

  return (
    <article className="space-y-3 rounded-2xl border border-border bg-card p-4 text-sm">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-foreground">{row.parti_label}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {VALGOMAT_PARTY_POSITION_STATUS_LABELS[row.status]}
            {row.reviewed_at ? ` · vurdert ${formatDate(row.reviewed_at)}` : ''}
          </p>
        </div>
        <PositionActions row={row} pendingId={pendingId} onAction={onAction} />
      </header>

      <div>
        <p className="text-xs font-medium text-muted-foreground">Påstand</p>
        <p className="mt-1 text-base text-foreground">{row.pastand_tekst}</p>
      </div>

      <div>
        <p className="text-xs font-medium text-muted-foreground">Stortingssak</p>
        <PublicSiteLink
          href={routes.sak(row.stortinget_issue_id)}
          className="mt-1 inline-flex min-h-11 items-center font-medium text-brand hover:underline"
        >
          {sakLabel}
        </PublicSiteLink>
      </div>

      <dl className="grid gap-2 sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted-foreground">Standpunkt</dt>
          <dd className="font-medium text-foreground">
            {formatValgomatPartyStandpunktLabel(row)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Kilde</dt>
          <dd className="font-medium text-foreground">
            {VALGOMAT_PARTY_POSITION_KILDE_TYPE_LABELS[row.kildetype]} (vekt{' '}
            {formatValgomatKildevektLabel(row.kildetype)})
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs text-muted-foreground">Kilde-URL</dt>
          <dd>
            <a
              href={row.kilde_url}
              className="inline-flex min-h-11 items-center break-all font-medium text-brand hover:underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              {row.kilde_url}
            </a>
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Kildedato</dt>
          <dd className="font-medium text-foreground">
            {row.kildedato ? formatDate(row.kildedato) : '—'}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Konfidens</dt>
          <dd className="font-medium text-foreground">{konfidensLabel(row.konfidens)}</dd>
        </div>
      </dl>

      <blockquote className="border-l-4 border-brand/40 bg-muted/30 px-3 py-2 text-base italic text-foreground">
        «{row.sitat}»
      </blockquote>
    </article>
  );
}

export default function AdminValgomatPartistandpunktClient({
  initialData,
  initialStatus = 'utkast',
  initialPartiId = '',
  initialQ = '',
  hidePageHeader = false,
}: {
  initialData: ValgomatPartyPositionAdminListResponse;
  initialStatus?: ValgomatPartyPositionStatusFilter;
  initialPartiId?: string;
  initialQ?: string;
  hidePageHeader?: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [data, setData] = useState(initialData);
  const [status, setStatus] = useState<ValgomatPartyPositionStatusFilter>(initialStatus);
  const [partiId, setPartiId] = useState(initialPartiId);
  const [q, setQ] = useState(initialQ);
  const [error, setError] = useState('');
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [listPending, startListTransition] = useTransition();
  const [skipInitialFetch, setSkipInitialFetch] = useState(true);
  const [debouncedQ, setDebouncedQ] = useState(initialQ);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(timer);
  }, [q]);

  const listPath = useMemo(
    () =>
      buildListQueryString({
        status,
        parti_id: partiId,
        q: debouncedQ,
      }),
    [status, partiId, debouncedQ],
  );

  const fetchList = useCallback(() => {
    startListTransition(async () => {
      setError('');
      try {
        const res = await fetch(`/api/admin/valgomat/party-positions${listPath}`, {
          cache: 'no-store',
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          setError(body.error ?? 'Kunne ikke hente listen');
          return;
        }
        const payload = (await res.json()) as ValgomatPartyPositionAdminListResponse;
        setData(payload);
      } catch {
        setError('Kunne ikke hente listen');
      }
    });
  }, [listPath]);

  useEffect(() => {
    const nextQs = listPath.replace(/^\?/, '');
    const currentQs = searchParams.toString();
    if (currentQs !== nextQs) {
      router.replace(`${routes.adminValgomatPartistandpunkt}${listPath}`, { scroll: false });
    }
  }, [listPath, router, searchParams]);

  useEffect(() => {
    if (skipInitialFetch) {
      setSkipInitialFetch(false);
      return;
    }
    fetchList();
  }, [status, partiId, debouncedQ, fetchList, skipInitialFetch]);

  const runAction = async (
    id: string,
    action: 'godkjenn' | 'avvis' | 'tilbakestill_utkast',
  ) => {
    if (action === 'avvis') {
      const ok = window.confirm('Avvis dette partistandpunktet?');
      if (!ok) return;
    }
    setPendingId(id);
    setError('');
    try {
      const res = await fetch(`/api/admin/valgomat/party-positions/${id}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const body = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!res.ok) {
        setError(body.message ?? body.error ?? 'Handlingen feilet');
        return;
      }
      fetchList();
    } catch {
      setError('Handlingen feilet');
    } finally {
      setPendingId(null);
    }
  };

  return (
    <div className="min-w-0 space-y-6">
      {hidePageHeader ? null : (
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-foreground sm:text-2xl">
            <ListChecks className="h-6 w-6 shrink-0 text-brand" aria-hidden />
            Valgomat — partistandpunkt
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Gjennomgå kildebelagte partistandpunkt fra pipeline. Ingenting her er synlig for
            brukere ennå.
          </p>
        </div>
      )}

      <FilterTokenBar
        aria-label="Filtrer partistandpunkt"
        tokens={[
          {
            id: 'status',
            label: 'Status',
            value: status,
            options: STATUS_OPTIONS.map((opt) => ({ value: opt.value, label: opt.label })),
            onChange: (value) => setStatus(value as ValgomatPartyPositionStatusFilter),
          },
          {
            id: 'parti',
            label: 'Parti',
            value: partiId || '__alle__',
            options: [
              { value: '__alle__', label: 'Alle partier' },
              ...PARTI_OPTIONS.map((opt) => ({ value: opt.value, label: opt.label })),
            ],
            onChange: (value) => setPartiId(value === '__alle__' ? '' : value),
          },
        ]}
      />

      <div>
        <label className="text-xs font-medium text-muted-foreground" htmlFor="valgomat-parti-q">
          Søk i påstand eller sak
        </label>
        <input
          id="valgomat-parti-q"
          type="search"
          value={q}
          onChange={(event) => setQ(event.target.value)}
          className={cn(
            'mt-1 flex min-h-11 w-full max-w-md rounded-lg border border-border bg-background px-3 text-sm text-foreground',
          )}
          placeholder="Tekst, sakstittel eller sak-id"
          autoComplete="off"
        />
      </div>

      {(error || listPending) && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {listPending ? (
            <span className="inline-flex items-center gap-2 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Oppdaterer …
            </span>
          ) : null}
          {error ? <p className="text-destructive">{error}</p> : null}
        </div>
      )}

      {data.items.length === 0 && !listPending ? (
        <EmptyState
          title="Ingen treff"
          description="Prøv et annet filter eller vent på nye utkast fra pipeline."
        />
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Viser {data.items.length} av {data.total} rader
          </p>

          <div className="hidden lg:block overflow-x-auto rounded-2xl border border-border">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-3 font-medium">Parti</th>
                  <th className="px-3 py-3 font-medium">Påstand / sak</th>
                  <th className="px-3 py-3 font-medium">Standpunkt</th>
                  <th className="px-3 py-3 font-medium">Kilde</th>
                  <th className="px-3 py-3 font-medium">Sitat</th>
                  <th className="px-3 py-3 font-medium">Dato / konfidens</th>
                  <th className="px-3 py-3 font-medium">Handling</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.items.map((row) => (
                  <tr key={row.id} className="align-top">
                    <td className="px-3 py-3 font-medium text-foreground">{row.parti_label}</td>
                    <td className="px-3 py-3 max-w-xs">
                      <p className="text-foreground">{row.pastand_tekst}</p>
                      <PublicSiteLink
                        href={routes.sak(row.stortinget_issue_id)}
                        className="mt-2 inline-flex min-h-11 items-center text-brand hover:underline"
                      >
                        {row.issue_title?.trim() || `Sak ${row.stortinget_issue_id}`}
                      </PublicSiteLink>
                    </td>
                    <td className="px-3 py-3 text-foreground">
                      {formatValgomatPartyStandpunktLabel(row)}
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-foreground">
                        {VALGOMAT_PARTY_POSITION_KILDE_TYPE_LABELS[row.kildetype]}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Vekt {formatValgomatKildevektLabel(row.kildetype)}
                      </p>
                      <a
                        href={row.kilde_url}
                        className="mt-1 inline-flex min-h-11 max-w-[14rem] items-center truncate text-brand hover:underline"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {row.kilde_url}
                      </a>
                    </td>
                    <td className="px-3 py-3 max-w-xs">
                      <blockquote className="border-l-4 border-brand/40 bg-muted/20 px-2 py-1 text-base italic text-foreground">
                        «{row.sitat}»
                      </blockquote>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-foreground">
                      <div>{row.kildedato ? formatDate(row.kildedato) : '—'}</div>
                      <div className="text-xs text-muted-foreground">
                        {konfidensLabel(row.konfidens)}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <PositionActions row={row} pendingId={pendingId} onAction={runAction} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-4 lg:hidden">
            {data.items.map((row) => (
              <PositionCard
                key={row.id}
                row={row}
                pendingId={pendingId}
                onAction={runAction}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}