'use client';

import Link from 'next/link';
import { AlertTriangle, ExternalLink, FileQuestion } from 'lucide-react';
import type { ParsedEditorialFactReceipt } from '@/lib/admin/redaksjonspult/fact-receipt-display';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { cn } from '@/lib/utils';

type Props = {
  parsed: ParsedEditorialFactReceipt;
  sourceLinks?: Array<{ label: string; url: string }>;
  className?: string;
};

function EmptyState() {
  return (
    <div className="flex flex-col items-start gap-2 rounded-xl border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">
      <FileQuestion className="h-5 w-5 text-muted-foreground" aria-hidden />
      <p className="font-medium text-foreground">Ingen faktakvittering vedlagt ennå</p>
      <p>
        Når n8n eller redaksjonen legger ved faktakvittering, vises kilder og sjekkede tall her.
        Eventuelle kildelenker fra selve utkastet listes under.
      </p>
    </div>
  );
}

export function RedaksjonspultFaktakvitteringPanel({ parsed, sourceLinks = [], className }: Props) {
  if (parsed.kind === 'empty' && sourceLinks.length === 0) {
    return (
      <div className={className}>
        <EmptyState />
      </div>
    );
  }

  return (
    <div className={cn('space-y-4', className)}>
      <div>
        <h2 className="text-base font-semibold text-foreground">Faktakvittering</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Internt grunnlagsnotat — vises aldri på folkets-meninger.no.
        </p>
      </div>

      {parsed.kind === 'empty' ? <EmptyState /> : null}

      {parsed.kind === 'plain' ? (
        <SurfaceCard className="p-4 text-sm" padded={false}>
          <p className="whitespace-pre-wrap break-words text-foreground">{parsed.text}</p>
          {parsed.extractedUrls.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {parsed.extractedUrls.map((url) => (
                <li key={url}>
                  <Link
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center gap-1 text-brand hover:underline"
                  >
                    {url}
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </SurfaceCard>
      ) : null}

      {parsed.kind === 'structured' ? (
        <div className="space-y-4">
          {parsed.summary ? (
            <SurfaceCard className="p-4 text-sm" padded={false}>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Oppsummering
              </p>
              <p className="mt-1 whitespace-pre-wrap break-words text-foreground">{parsed.summary}</p>
            </SurfaceCard>
          ) : null}

          {parsed.counterpart?.status === 'missing' ? (
            <FactReceiptWarningCallout
              title="Motpart mangler i dokumentene"
              body={
                parsed.counterpart.note ??
                'Faktakvitteringen signaliserer at motpart eller motstander ikke er dekket av kildene ennå.'
              }
            />
          ) : null}

          {parsed.sources.length > 0 ? (
            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-foreground">Kilder</h3>
              <ul className="space-y-2">
                {parsed.sources.map((source) => (
                  <li
                    key={`${source.url}-${source.label}`}
                    className="rounded-xl border border-border bg-card p-3 text-sm"
                  >
                    <Link
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center gap-1 font-medium text-brand hover:underline"
                    >
                      {source.label}
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    </Link>
                    {source.note ? (
                      <p className="mt-1 text-muted-foreground">{source.note}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {parsed.verifiedNumbers.length > 0 ? (
            <FactList title="Sjekkede tall" rows={parsed.verifiedNumbers} />
          ) : null}

          {parsed.verifiedDates.length > 0 ? (
            <FactList title="Sjekkede datoer" rows={parsed.verifiedDates} />
          ) : null}

          {parsed.attributionChecks.length > 0 ? (
            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-foreground">Parti og aktører</h3>
              <ul className="space-y-2">
                {parsed.attributionChecks.map((row) => (
                  <li
                    key={`${row.actor}-${row.ok}`}
                    className="flex items-start justify-between gap-3 rounded-xl border border-border bg-card p-3 text-sm"
                  >
                    <span className="font-medium text-foreground">{row.actor}</span>
                    <span
                      className={cn(
                        'shrink-0 rounded-full px-2 py-0.5 text-xs font-medium',
                        row.ok
                          ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                          : 'bg-amber-100 text-amber-950 dark:bg-amber-950/40 dark:text-amber-100',
                      )}
                    >
                      {row.ok ? 'OK' : 'Sjekk'}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {parsed.warnings.length > 0 ? (
            <ul className="space-y-2">
              {parsed.warnings.map((warning) => (
                <FactReceiptWarningCallout key={warning} title="Merknad" body={warning} />
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {sourceLinks.length > 0 ? (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-foreground">Kilder i utkastet</h3>
          <ul className="space-y-2">
            {sourceLinks.map((source) => (
              <li key={source.url}>
                <Link
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-1 text-sm text-brand hover:underline"
                >
                  {source.label}
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function FactList(props: {
  title: string;
  rows: Array<{ label: string; value: string; source?: string }>;
}) {
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold text-foreground">{props.title}</h3>
      <ul className="space-y-2">
        {props.rows.map((row) => (
          <li
            key={`${row.label}-${row.value}`}
            className="rounded-xl border border-border bg-card p-3 text-sm"
          >
            <p className="font-medium text-foreground">{row.label}</p>
            <p className="mt-0.5 text-foreground">{row.value}</p>
            {row.source ? <p className="mt-1 text-muted-foreground">{row.source}</p> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

function FactReceiptWarningCallout({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-sm dark:border-amber-900/60 dark:bg-amber-950/30">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-800 dark:text-amber-200" aria-hidden />
      <div>
        <p className="font-medium text-foreground">{title}</p>
        <p className="mt-1 text-muted-foreground">{body}</p>
      </div>
    </div>
  );
}