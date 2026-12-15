'use client';

import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import { Loader2 } from 'lucide-react';
import { PublicSiteLink } from '@/components/admin/public-site-link';
import { EmptyState } from '@/components/dashboard/empty-state';
import { FilterTokenBar } from '@/components/ui/filter-token-bar';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { formatDate } from '@/lib/format/date';
import { cn } from '@/lib/utils';
import type {
  StortingetIssuePickItem,
  ValgomatPastandAdminListItem,
  ValgomatPastandAdminListResponse,
} from '@/lib/valgomat/party-positions/pastander-admin-service';

type AktivFilter = 'true' | 'false' | 'alle';

const AKTIV_OPTIONS: { value: AktivFilter; label: string }[] = [
  { value: 'true', label: 'Aktive' },
  { value: 'false', label: 'Deaktiverte' },
  { value: 'alle', label: 'Alle' },
];

function buildPastanderQuery(input: {
  aktiv: AktivFilter;
  q: string;
}): string {
  const params = new URLSearchParams();
  params.set('aktiv', input.aktiv);
  if (input.q.trim()) params.set('q', input.q.trim());
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export default function AdminValgomatPastanderClient({
  initialData,
  initialAktiv = 'true',
  initialQ = '',
}: {
  initialData: ValgomatPastandAdminListResponse;
  initialAktiv?: AktivFilter;
  initialQ?: string;
}) {
  const [data, setData] = useState(initialData);
  const [aktiv, setAktiv] = useState<AktivFilter>(initialAktiv);
  const [q, setQ] = useState(initialQ);
  const [debouncedQ, setDebouncedQ] = useState(initialQ);
  const [error, setError] = useState('');
  const [listPending, startListTransition] = useTransition();
  const [actionPendingId, setActionPendingId] = useState<string | null>(null);
  const [skipInitialFetch, setSkipInitialFetch] = useState(true);

  const [issueQuery, setIssueQuery] = useState('');
  const [issueResults, setIssueResults] = useState<StortingetIssuePickItem[]>([]);
  const [issueSearchPending, setIssueSearchPending] = useState(false);
  const [selectedIssueId, setSelectedIssueId] = useState('');
  const [newTekst, setNewTekst] = useState('');
  const [createPending, setCreatePending] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTekst, setEditTekst] = useState('');
  const [editIssueId, setEditIssueId] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(timer);
  }, [q]);

  const listPath = useMemo(
    () => buildPastanderQuery({ aktiv, q: debouncedQ }),
    [aktiv, debouncedQ],
  );

  const fetchList = useCallback(() => {
    startListTransition(async () => {
      setError('');
      try {
        const res = await fetch(`/api/admin/valgomat/pastander${listPath}`, {
          cache: 'no-store',
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          setError(body.error ?? 'Kunne ikke hente påstander');
          return;
        }
        const payload = (await res.json()) as ValgomatPastandAdminListResponse;
        setData(payload);
      } catch {
        setError('Kunne ikke hente påstander');
      }
    });
  }, [listPath]);

  useEffect(() => {
    if (skipInitialFetch) {
      setSkipInitialFetch(false);
      return;
    }
    fetchList();
  }, [aktiv, debouncedQ, fetchList, skipInitialFetch]);

  useEffect(() => {
    const trimmed = issueQuery.trim();
    if (trimmed.length < 2) {
      setIssueResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setIssueSearchPending(true);
      try {
        const res = await fetch(
          `/api/admin/valgomat/stortinget-issues/search?q=${encodeURIComponent(trimmed)}`,
          { cache: 'no-store' },
        );
        if (!res.ok) return;
        const body = (await res.json()) as { items: StortingetIssuePickItem[] };
        setIssueResults(body.items ?? []);
      } finally {
        setIssueSearchPending(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [issueQuery]);

  const selectIssue = (item: StortingetIssuePickItem) => {
    setSelectedIssueId(item.id);
    setIssueQuery(`${item.id} — ${item.title ?? 'Uten tittel'}`);
    setIssueResults([]);
  };

  const createPastand = async () => {
    const issueId = selectedIssueId.trim() || issueQuery.trim();
    if (!issueId || !newTekst.trim()) {
      setError('Velg sak og skriv påstandstekst.');
      return;
    }
    setCreatePending(true);
    setError('');
    try {
      const res = await fetch('/api/admin/valgomat/pastander', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stortinget_issue_id: issueId.split(/\s/)[0],
          tekst: newTekst.trim(),
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!res.ok) {
        setError(body.message ?? body.error ?? 'Kunne ikke opprette påstand');
        return;
      }
      setNewTekst('');
      setIssueQuery('');
      setSelectedIssueId('');
      fetchList();
    } catch {
      setError('Kunne ikke opprette påstand');
    } finally {
      setCreatePending(false);
    }
  };

  const startEdit = (row: ValgomatPastandAdminListItem) => {
    setEditingId(row.id);
    setEditTekst(row.tekst);
    setEditIssueId(row.stortinget_issue_id);
  };

  const saveEdit = async (id: string) => {
    setActionPendingId(id);
    setError('');
    try {
      const res = await fetch(`/api/admin/valgomat/pastander/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tekst: editTekst.trim(),
          stortinget_issue_id: editIssueId.trim(),
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!res.ok) {
        setError(body.message ?? body.error ?? 'Kunne ikke lagre endringer');
        return;
      }
      setEditingId(null);
      fetchList();
    } catch {
      setError('Kunne ikke lagre endringer');
    } finally {
      setActionPendingId(null);
    }
  };

  const deactivate = async (id: string) => {
    if (!window.confirm('Deaktiver denne påstanden? Eksisterende partistandpunkt påvirkes ikke.')) {
      return;
    }
    setActionPendingId(id);
    setError('');
    try {
      const res = await fetch(`/api/admin/valgomat/pastander/${id}/deaktiver`, {
        method: 'POST',
      });
      const body = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!res.ok) {
        setError(body.message ?? body.error ?? 'Kunne ikke deaktivere');
        return;
      }
      fetchList();
    } catch {
      setError('Kunne ikke deaktivere');
    } finally {
      setActionPendingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <h2 className="text-lg font-semibold text-foreground">Ny påstand</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Koble påstanden til en Stortingssak. Søk på tittel eller lim inn sak-id.
        </p>
        <div className="mt-4 space-y-3">
          <div className="relative">
            <label className="text-xs font-medium text-muted-foreground" htmlFor="pastander-sak">
              Stortingssak
            </label>
            <input
              id="pastander-sak"
              type="search"
              value={issueQuery}
              onChange={(event) => {
                setIssueQuery(event.target.value);
                setSelectedIssueId('');
              }}
              className="mt-1 flex min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm"
              placeholder="Søk eller lim inn sak-id"
              autoComplete="off"
            />
            {issueSearchPending ? (
              <Loader2 className="absolute right-3 top-9 h-4 w-4 animate-spin text-muted-foreground" />
            ) : null}
            {issueResults.length > 0 ? (
              <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-border bg-card shadow-md">
                {issueResults.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="min-h-11 w-full px-3 py-2 text-left text-sm hover:bg-muted/50"
                      onClick={() => selectIssue(item)}
                    >
                      <span className="font-medium text-foreground">{item.id}</span>
                      <span className="mt-0.5 block text-muted-foreground line-clamp-2">
                        {item.title ?? 'Uten tittel'}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground" htmlFor="pastander-tekst">
              Påstandstekst
            </label>
            <textarea
              id="pastander-tekst"
              value={newTekst}
              onChange={(event) => setNewTekst(event.target.value)}
              rows={3}
              className="mt-1 flex min-h-[5.5rem] w-full rounded-lg border border-border bg-background px-3 py-2 text-base"
              placeholder="Formuler påstanden som partistandpunkt senere kan knyttes til."
            />
          </div>
          <Button
            type="button"
            className="min-h-11"
            disabled={createPending}
            onClick={createPastand}
          >
            Opprett påstand
          </Button>
        </div>
      </section>

      <FilterTokenBar
        aria-label="Filtrer påstander"
        tokens={[
          {
            id: 'aktiv',
            label: 'Status',
            value: aktiv,
            options: AKTIV_OPTIONS.map((opt) => ({ value: opt.value, label: opt.label })),
            onChange: (value) => setAktiv(value as AktivFilter),
          },
        ]}
      />

      <div>
        <label className="text-xs font-medium text-muted-foreground" htmlFor="pastander-list-q">
          Søk
        </label>
        <input
          id="pastander-list-q"
          type="search"
          value={q}
          onChange={(event) => setQ(event.target.value)}
          className={cn(
            'mt-1 flex min-h-11 w-full max-w-md rounded-lg border border-border bg-background px-3 text-sm',
          )}
          placeholder="Tekst, sak eller tittel"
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
          title="Ingen påstander"
          description="Opprett en påstand for å la pipeline fylle inn partistandpunkt."
        />
      ) : (
        <ul className="space-y-3">
          {data.items.map((row) => {
            const editing = editingId === row.id;
            const busy = actionPendingId === row.id;
            return (
              <li
                key={row.id}
                className="rounded-2xl border border-border bg-card p-4 text-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {row.aktiv ? 'Aktiv' : 'Deaktivert'} · opprettet {formatDate(row.created_at)}
                    </p>
                    <PublicSiteLink
                      href={routes.sak(row.stortinget_issue_id)}
                      className="mt-1 inline-flex min-h-11 items-center font-medium text-brand hover:underline"
                    >
                      {row.issue_title?.trim() || `Sak ${row.stortinget_issue_id}`}
                    </PublicSiteLink>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {editing ? (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          className="min-h-11"
                          disabled={busy}
                          onClick={() => saveEdit(row.id)}
                        >
                          Lagre
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="min-h-11"
                          onClick={() => setEditingId(null)}
                        >
                          Avbryt
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          className="min-h-11"
                          disabled={busy || !row.aktiv}
                          onClick={() => startEdit(row)}
                        >
                          Rediger
                        </Button>
                        {row.aktiv ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="min-h-11"
                            disabled={busy}
                            onClick={() => deactivate(row.id)}
                          >
                            Deaktiver
                          </Button>
                        ) : null}
                      </>
                    )}
                  </div>
                </div>
                {editing ? (
                  <div className="mt-3 space-y-2">
                    <label className="text-xs font-medium text-muted-foreground">
                      Sak-id
                      <input
                        value={editIssueId}
                        onChange={(event) => setEditIssueId(event.target.value)}
                        className="mt-1 flex min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm"
                      />
                    </label>
                    <label className="text-xs font-medium text-muted-foreground">
                      Påstandstekst
                      <textarea
                        value={editTekst}
                        onChange={(event) => setEditTekst(event.target.value)}
                        rows={3}
                        className="mt-1 flex w-full rounded-lg border border-border bg-background px-3 py-2 text-base"
                      />
                    </label>
                  </div>
                ) : (
                  <p className="mt-3 text-base text-foreground">{row.tekst}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}