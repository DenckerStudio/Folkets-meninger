'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { SakssokSourceOverview } from '@/components/admin/motion/sakssok-source-overview';
import { ResearchSearchField } from '@/components/admin/motion/research-search-field';
import {
  ResearchTimeline,
  ResearchTimelineContent,
  ResearchTimelineHeader,
  ResearchTimelineIndicator,
  ResearchTimelineItem,
  ResearchTimelineSeparator,
  ResearchTimelineTitle,
} from '@/components/admin/motion/research-timeline';
import { cn } from '@/lib/utils';
import { buildDefaultSubSearches } from '@/lib/admin/research/sakssok/sub-searches';
import type { SakssokSubSearch } from '@/lib/admin/research/sakssok/schema';
import { formatSakssokFactReceiptSummary } from '@/lib/admin/research/sakssok/fact-receipt';
import { sakssokFactReceiptSchema } from '@/lib/admin/research/sakssok/schema';

type DossierRow = {
  id: string;
  problem_statement: string;
  status: 'queued' | 'running' | 'done' | 'failed';
  progress: Record<string, unknown>;
  sub_searches: SakssokSubSearch[];
  dossier: unknown;
  fact_receipt: string | null;
  error: string | null;
  blog_draft_slug: string | null;
  poll_draft_id: string | null;
  created_at: string;
  updated_at?: string;
};

type Props = {
  initialRows: DossierRow[];
  feedStatus: Array<{
    kilde: string;
    omrade: string;
    kildetype: string;
    status: string;
    feilmelding: string | null;
  }>;
  fagmedierMissing: boolean;
  /** Når satt skjules sideheader — beskrivelse ligger i ResearchLayoutShell. */
  embeddedInResearchShell?: boolean;
};

export function ResearchSakssokClient({
  initialRows,
  feedStatus,
  fagmedierMissing,
  embeddedInResearchShell = false,
}: Props) {
  const searchParams = useSearchParams();
  const dossierFromUrl = searchParams.get('dossier');
  const [rows, setRows] = useState(initialRows);
  const [activeId, setActiveId] = useState<string | null>(
    dossierFromUrl ?? initialRows[0]?.id ?? null,
  );
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const active = useMemo(
    () => rows.find((row) => row.id === activeId) ?? null,
    [rows, activeId],
  );

  const displaySubSearches = useMemo(() => {
    if (!active) return [];
    if (active.sub_searches.length > 0) return active.sub_searches;
    return buildDefaultSubSearches(active.problem_statement);
  }, [active]);

  const refreshDossier = useCallback(async (id: string) => {
    const res = await fetch(`/api/admin/research/sakssok/${encodeURIComponent(id)}`, {
      cache: 'no-store',
    });
    if (!res.ok) return;
    const json = (await res.json()) as { dossier: DossierRow };
    setRows((prev) => {
      const next = prev.filter((row) => row.id !== id);
      return [json.dossier, ...next];
    });
  }, []);

  useEffect(() => {
    if (!dossierFromUrl) return;
    setActiveId(dossierFromUrl);
    void refreshDossier(dossierFromUrl);
  }, [dossierFromUrl, refreshDossier]);

  useEffect(() => {
    if (!active || active.status === 'done' || active.status === 'failed') return;
    const timer = setInterval(() => {
      void refreshDossier(active.id);
    }, 2500);
    return () => clearInterval(timer);
  }, [active, refreshDossier]);

  async function startSearch() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch('/api/admin/research/sakssok', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          problem_statement: problem,
        }),
      });
      const json = (await res.json()) as { dossier?: DossierRow; message?: string };
      if (!res.ok || !json.dossier) {
        setMessage(json.message ?? 'Kunne ikke starte sakssøk');
        return;
      }
      setRows((prev) => [json.dossier!, ...prev.filter((r) => r.id !== json.dossier!.id)]);
      setActiveId(json.dossier.id);
      setProblem('');
    } finally {
      setBusy(false);
    }
  }

  async function rerun() {
    if (!active) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(
        `/api/admin/research/sakssok/${encodeURIComponent(active.id)}/rerun`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sub_searches: active.sub_searches }),
        },
      );
      const json = (await res.json()) as { dossier?: DossierRow; message?: string };
      if (!res.ok || !json.dossier) {
        setMessage(json.message ?? 'Kunne ikke kjøre søket på nytt');
        return;
      }
      setRows((prev) => [json.dossier!, ...prev.filter((r) => r.id !== json.dossier!.id)]);
    } finally {
      setBusy(false);
    }
  }

  function updateSubSearch(id: SakssokSubSearch['id'], patch: Partial<SakssokSubSearch>) {
    if (!active) return;
    const base =
      active.sub_searches.length > 0
        ? active.sub_searches
        : buildDefaultSubSearches(active.problem_statement);
    const sub_searches = base.map((row) => (row.id === id ? { ...row, ...patch } : row));
    setRows((prev) =>
      prev.map((row) => (row.id === active.id ? { ...row, sub_searches } : row)),
    );
  }

  const dossier =
    active?.dossier && typeof active.dossier === 'object'
      ? (active.dossier as Record<string, unknown>)
      : undefined;

  const progressStep =
    active?.status === 'done' ? 4 : active?.status === 'running' ? 2 : active ? 1 : 0;

  return (
    <div className="space-y-8" data-testid="research-sakssok-root">
      {embeddedInResearchShell ? null : (
        <header className="space-y-2">
          <h2 className="text-xl font-semibold tracking-tight">Sakssøk</h2>
          <p className="text-muted-foreground max-w-3xl text-sm">
            Skriv et problem og få en lagret saksmappe med kilder fra Stortinget, Lovdata, EU/EØS,
            regjeringen, nyhetsoverskrifter og fagmedier. Lokale modeller tolker ikke retten —
            vurder lovutdrag selv.
          </p>
        </header>
      )}

      <section className="space-y-3 rounded-xl border border-border bg-card p-4">
        <ResearchSearchField
          id="sakssok-problem"
          data-testid="sakssok-problem-input"
          label="Problemstilling"
          value={problem}
          onChange={setProblem}
          placeholder="Tesla FSD godkjenning i Norge"
          showSearchIcon={false}
        />
        <Button
          type="button"
          className="min-h-11"
          data-testid="sakssok-start-button"
          disabled={busy || problem.trim().length < 3}
          onClick={() => void startSearch()}
        >
          {busy ? 'Starter…' : 'Start sakssøk'}
        </Button>
        {message ? <p className="text-destructive text-sm">{message}</p> : null}
      </section>

      <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="space-y-2">
          <h2 className="text-sm font-medium">Tidligere søk</h2>
          <ul className="space-y-2" data-testid="sakssok-history-list">
            {rows.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  className={cn(
                    'w-full rounded-lg border px-3 py-2 text-left text-sm transition-colors min-h-11',
                    row.id === activeId
                      ? 'border-brand bg-brand/10'
                      : 'border-border hover:bg-muted',
                  )}
                  onClick={() => setActiveId(row.id)}
                >
                  <span className="line-clamp-2 font-medium">{row.problem_statement}</span>
                  <span className="text-muted-foreground text-xs">
                    {sakssokStatusLabel(row.status)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <div className="space-y-6">
          {active ? (
            <>
              <section className="rounded-xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold">{active.problem_statement}</h2>
                  <span className="text-muted-foreground text-sm" data-testid="sakssok-status">
                    {sakssokStatusLabel(active.status)}
                  </span>
                </div>
                {active && progressStep > 0 ? (
                  <ResearchTimeline
                    value={progressStep}
                    className="mt-4"
                    data-testid="sakssok-progress-timeline"
                  >
                    <ResearchTimelineItem step={1}>
                      <ResearchTimelineIndicator />
                      <ResearchTimelineSeparator />
                      <ResearchTimelineHeader>
                        <ResearchTimelineTitle>Søk opprettet</ResearchTimelineTitle>
                      </ResearchTimelineHeader>
                      <ResearchTimelineContent>Problemstillingen er lagret.</ResearchTimelineContent>
                    </ResearchTimelineItem>
                    <ResearchTimelineItem step={2}>
                      <ResearchTimelineIndicator />
                      <ResearchTimelineSeparator />
                      <ResearchTimelineHeader>
                        <ResearchTimelineTitle>Henter kilder</ResearchTimelineTitle>
                      </ResearchTimelineHeader>
                      <ResearchTimelineContent>
                        Stortinget, Lovdata, nyheter og fagfelt.
                      </ResearchTimelineContent>
                    </ResearchTimelineItem>
                    <ResearchTimelineItem step={3}>
                      <ResearchTimelineIndicator />
                      <ResearchTimelineSeparator />
                      <ResearchTimelineHeader>
                        <ResearchTimelineTitle>Saksmappe klar</ResearchTimelineTitle>
                      </ResearchTimelineHeader>
                      <ResearchTimelineContent>
                        Oppsummering og fakta kvittering er tilgjengelig.
                      </ResearchTimelineContent>
                    </ResearchTimelineItem>
                  </ResearchTimeline>
                ) : null}
                {active.error ? (
                  <p className="text-destructive mt-2 text-sm">{active.error}</p>
                ) : null}
                <p className="text-muted-foreground mt-2 text-sm">
                  {String(active.progress?.message ?? '')}
                </p>
              </section>

              <section className="space-y-3 rounded-xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-medium">Del-søk</h3>
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11"
                    data-testid="sakssok-rerun-button"
                    disabled={busy || active.status === 'running'}
                    onClick={() => void rerun()}
                  >
                    Kjør på nytt
                  </Button>
                </div>
                <ul className="space-y-3">
                  {displaySubSearches.map((sub) => (
                    <li key={sub.id} className="rounded-lg border border-border p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="flex items-center gap-2 text-sm font-medium">
                          <input
                            type="checkbox"
                            checked={sub.enabled}
                            onChange={(e) =>
                              updateSubSearch(sub.id, { enabled: e.target.checked })
                            }
                          />
                          {sub.label}
                        </label>
                        <span className="text-muted-foreground text-xs">
                          {subSearchStatusLabel(sub.status)}
                        </span>
                      </div>
                      <Textarea
                        className="mt-2 min-h-11"
                        value={sub.query}
                        onChange={(e) => updateSubSearch(sub.id, { query: e.target.value })}
                      />
                    </li>
                  ))}
                </ul>
              </section>

              {active.status === 'done' && dossier ? (
                <SakssokDossierSections dossier={dossier} factReceipt={active.fact_receipt} />
              ) : null}

              {active.status === 'done' ? (
                <section className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    className="min-h-11"
                    data-testid="sakssok-blog-draft-button"
                    variant="secondary"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const res = await fetch(
                          `/api/admin/research/sakssok/${encodeURIComponent(active.id)}/blog-draft`,
                          { method: 'POST' },
                        );
                        const json = (await res.json()) as { message?: string };
                        setMessage(res.ok ? 'Bloggutkast opprettet (kladd).' : json.message ?? 'Feil');
                        if (res.ok) await refreshDossier(active.id);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Opprett bloggutkast
                  </Button>
                  <Button
                    type="button"
                    className="min-h-11"
                    data-testid="sakssok-poll-draft-button"
                    variant="secondary"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const res = await fetch(
                          `/api/admin/research/sakssok/${encodeURIComponent(active.id)}/poll-draft`,
                          { method: 'POST' },
                        );
                        const json = (await res.json()) as { message?: string };
                        setMessage(
                          res.ok ? 'Avstemning opprettet som kladd.' : json.message ?? 'Feil',
                        );
                        if (res.ok) await refreshDossier(active.id);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Opprett avstemning (kladd)
                  </Button>
                  {active.blog_draft_slug ? (
                    <p className="text-muted-foreground self-center text-sm">
                      Blogg-slug: {active.blog_draft_slug}
                    </p>
                  ) : null}
                </section>
              ) : null}
            </>
          ) : (
            <p className="text-muted-foreground text-sm">Velg eller start et sakssøk.</p>
          )}

          <SakssokSourceOverview rows={feedStatus} tableMissing={fagmedierMissing} />
        </div>
      </div>
    </div>
  );
}

function SakssokDossierSections({
  dossier,
  factReceipt,
}: {
  dossier: Record<string, unknown>;
  factReceipt: string | null;
}) {
  const claims = (key: string) =>
    (Array.isArray(dossier[key]) ? dossier[key] : []) as Array<{
      text: string;
      url: string;
      date: string;
    }>;

  return (
    <div className="space-y-4" data-testid="sakssok-dossier-sections">
      <Section title="Status" testId="sakssok-section-status">
        <p>{String(dossier.status_summary ?? '')}</p>
      </Section>
      <Section title="Gjeldende regulering" testId="sakssok-section-regulation">
        {dossier.regulation && typeof dossier.regulation === 'object' ? (
          <RegulationBlock reg={dossier.regulation as Record<string, unknown>} />
        ) : (
          <p className="text-muted-foreground text-sm">Ingen lovhenvisning funnet.</p>
        )}
      </Section>
      {typeof dossier.argument_proposition === 'string' &&
      dossier.argument_proposition.trim() ? (
        <p className="text-sm font-medium" data-testid="sakssok-argument-proposition">
          {String(dossier.argument_proposition)}
        </p>
      ) : null}
      {typeof dossier.arguments_extraction_note === 'string' &&
      dossier.arguments_extraction_note.trim() ? (
        <p
          className="text-muted-foreground text-sm"
          data-testid="sakssok-arguments-extraction-note"
        >
          {String(dossier.arguments_extraction_note)}
        </p>
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
        <Section title="Argumenter for" testId="sakssok-section-for">
          <ClaimList claims={claims('arguments_for')} />
        </Section>
        <Section title="Argumenter mot" testId="sakssok-section-against">
          <ClaimList claims={claims('arguments_against')} />
        </Section>
      </div>
      {Array.isArray(dossier.arguments_other) && dossier.arguments_other.length > 0 ? (
        <details
          className="rounded-xl border border-border bg-card p-4"
          data-testid="sakssok-section-other-statements"
        >
          <summary className="cursor-pointer min-h-11 font-medium">
            Andre utsagn fra kildene ({dossier.arguments_other.length})
          </summary>
          <div className="mt-3">
            <ClaimList
              claims={
                dossier.arguments_other as Array<{
                  text: string;
                  url: string;
                  date: string;
                  source_label?: string;
                }>
              }
            />
          </div>
        </details>
      ) : null}
      <Section title="Hvem mener hva" testId="sakssok-section-positions">
        <ClaimList claims={claims('positions')} />
      </Section>
      {Array.isArray(dossier.claims_without_date) && dossier.claims_without_date.length > 0 ? (
        <Section title="Påstander uten dato" testId="sakssok-section-undated">
          <ClaimList
            claims={
              dossier.claims_without_date as Array<{
                text: string;
                url: string;
                date: string;
                source_label?: string;
              }>
            }
          />
        </Section>
      ) : null}
      <Section title="Tidslinje" testId="sakssok-section-timeline">
        <Timeline
          items={
            (Array.isArray(dossier.timeline) ? dossier.timeline : []) as Array<{
              label: string;
              url: string;
              date: string;
              source_label?: string;
            }>
          }
        />
      </Section>
      <Section title="Det som mangler" testId="sakssok-section-gaps">
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {(Array.isArray(dossier.gaps) ? dossier.gaps : []).map((gap) => (
            <li key={String(gap)}>{String(gap)}</li>
          ))}
        </ul>
        {dossier.missing_counterpart ? (
          <p className="mt-2 text-sm font-medium" data-testid="sakssok-missing-counterpart">
            {String(dossier.missing_counterpart)}
          </p>
        ) : (
          <p className="text-muted-foreground mt-2 text-sm" data-testid="sakssok-missing-counterpart">
            Begge sider er representert i minst én påstand.
          </p>
        )}
      </Section>
      {factReceipt ? (
        <FactReceiptSection receiptRaw={factReceipt} />
      ) : null}
    </div>
  );
}

function Section({
  title,
  children,
  testId,
}: {
  title: string;
  children: React.ReactNode;
  testId?: string;
}) {
  return (
    <section className="rounded-xl border border-border bg-card p-4" data-testid={testId}>
      <h3 className="mb-2 font-medium">{title}</h3>
      {children}
    </section>
  );
}

function sakssokStatusLabel(status: DossierRow['status']): string {
  switch (status) {
    case 'queued':
      return 'I kø';
    case 'running':
      return 'Søker';
    case 'done':
      return 'Ferdig';
    case 'failed':
      return 'Feilet';
    default: {
      const _never: never = status;
      return _never;
    }
  }
}

function subSearchStatusLabel(status: SakssokSubSearch['status'] | undefined): string {
  switch (status) {
    case 'running':
      return 'Søker';
    case 'done':
      return 'Ferdig';
    case 'failed':
      return 'Feilet';
    case 'skipped':
      return 'Hoppet over';
    case 'pending':
    default:
      return 'Venter';
  }
}

function FactReceiptSection({ receiptRaw }: { receiptRaw: string }) {
  let summary = receiptRaw;
  try {
    const parsed = sakssokFactReceiptSchema.parse(JSON.parse(receiptRaw));
    summary = formatSakssokFactReceiptSummary(parsed);
  } catch {
    // behold råtekst som fallback
  }
  return (
    <details
      className="rounded-xl border border-border bg-card p-4"
      data-testid="sakssok-section-receipt"
    >
      <summary className="cursor-pointer font-medium">Faktakvittering (admin)</summary>
      <p className="text-muted-foreground mt-3 whitespace-pre-wrap text-sm">{summary}</p>
    </details>
  );
}

function ClaimList({
  claims,
}: {
  claims: Array<{
    text: string;
    url: string;
    date: string;
    source_label?: string;
    argument_relevance?: 'direct' | 'indirect';
  }>;
}) {
  if (claims.length === 0) {
    return <p className="text-muted-foreground text-sm">Ingen funnet.</p>;
  }
  return (
    <ul className="space-y-2 text-sm">
      {claims.map((claim) => (
        <li key={`${claim.url}-${claim.text.slice(0, 24)}`} data-testid="sakssok-claim">
          <p>
            {claim.text}
            {claim.argument_relevance === 'indirect' ? (
              <span
                className="text-muted-foreground ml-2 text-xs font-normal"
                data-testid="sakssok-claim-indirect"
              >
                (indirekte)
              </span>
            ) : null}
          </p>
          <Link
            href={claim.url}
            className="text-brand underline-offset-2 hover:underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            {claim.source_label?.trim() || 'Kilde'}
          </Link>
          <span className="text-muted-foreground">
            {' '}
            · {claim.date === 'Dato ukjent' ? 'Dato ukjent' : claim.date}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Timeline({
  items,
}: {
  items: Array<{ label?: string; text?: string; url: string; date: string; source_label?: string }>;
}) {
  if (items.length === 0) return <p className="text-muted-foreground text-sm">Ingen funnet.</p>;
  const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date));
  return (
    <ul className="space-y-2 text-sm">
      {sorted.map((item) => (
        <li key={`${item.date}-${item.url}`}>
          <span className="font-medium">{item.date}</span> — {item.label ?? item.text}{' '}
          <Link href={item.url} className="text-brand hover:underline" target="_blank" rel="noreferrer">
            {item.source_label?.trim() || 'Kilde'}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function RegulationBlock({ reg }: { reg: Record<string, unknown> }) {
  return (
    <div className="space-y-2 text-sm">
      <p className="font-medium">{String(reg.reference ?? '')}</p>
      <blockquote className="border-l-2 border-border pl-3 italic">
        {String(reg.excerpt ?? '')}
      </blockquote>
      <p>
        <Link
          href={String(reg.url ?? '#')}
          className="text-brand hover:underline"
          target="_blank"
          rel="noreferrer"
        >
          Lovdata
        </Link>
        <span className="text-muted-foreground"> · {String(reg.date ?? '')}</span>
      </p>
    </div>
  );
}