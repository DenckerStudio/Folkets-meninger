'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { GitCompare, Users } from 'lucide-react';
import { PartyLogo } from '@/components/politikere/party-logo';
import { PartyMark } from '@/components/motion/party-mark';
import {
  groupPartiesByBucket,
  type PartyStemmekartRow,
  type PartyVoteBucket,
  type StemmekartBundle,
  type StemmekartOutcomeKind,
} from '@/lib/sak/stemmekart';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { SAKSBRIEF_STEMMEKART_ANCHOR_ID } from '@/lib/sak/anchors';

const BUCKET_LABELS: Record<PartyVoteBucket, string> = {
  for: 'For',
  mot: 'Mot',
  delt: 'Delt stemme',
  ikke_tilstede: 'Ikke til stede',
};

const BUCKET_BADGE_CLASS: Record<PartyVoteBucket, string> = {
  for: 'bg-brand/12 text-brand border-brand/25',
  mot: 'bg-brand-accent/12 text-brand-accent border-brand-accent/25',
  delt: 'bg-amber-500/10 text-amber-950 dark:text-amber-100 border-amber-500/25',
  ikke_tilstede: 'bg-muted text-muted-foreground border-border',
};

const OUTCOME_BADGE_CLASS: Record<StemmekartOutcomeKind, string> = {
  vedtatt: 'bg-brand/12 text-brand border-brand/30',
  ikke_vedtatt: 'bg-brand-accent/12 text-brand-accent border-brand-accent/30',
  under_behandling: 'bg-muted text-foreground border-border',
  ingen_votering: 'bg-muted text-muted-foreground border-border',
};

function MajorityBar({
  forPercent,
  motPercent,
  absentPercent,
  forCount,
  motCount,
  absentCount,
  representantTotal,
}: {
  forPercent: number;
  motPercent: number;
  absentPercent: number;
  forCount: number;
  motCount: number;
  absentCount: number;
  representantTotal: number;
}) {
  const shareLabel = `${representantTotal} representanter`;
  const segments = [
    { key: 'for', width: forPercent, className: 'bg-brand', label: 'For' },
    { key: 'mot', width: motPercent, className: 'bg-brand-accent', label: 'Mot' },
    {
      key: 'absent',
      width: absentPercent,
      className: 'bg-muted-foreground/35',
      label: 'Ikke til stede',
    },
  ].filter((s) => s.width > 0);

  return (
    <div className="space-y-2">
      <div
        className="flex h-4 overflow-hidden rounded-full bg-muted"
        role="img"
        aria-label={`Stemmefordeling blant ${representantTotal} representanter: For ${forPercent} prosent, Mot ${motPercent} prosent, ikke til stede ${absentPercent} prosent`}
      >
        {segments.map((segment) => (
          <div
            key={segment.key}
            className={cn('h-full min-w-[2px]', segment.className)}
            style={{ width: `${segment.width}%` }}
            title={segment.label}
          />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <li>
          <span className="font-medium text-brand">For</span> {forCount} · {forPercent} % av{' '}
          {shareLabel}
        </li>
        <li>
          <span className="font-medium text-brand-accent">Mot</span> {motCount} · {motPercent} % av{' '}
          {shareLabel}
        </li>
        {absentCount > 0 ? (
          <li>
            <span className="font-medium text-foreground">Ikke til stede</span> {absentCount} ·{' '}
            {absentPercent} % av {shareLabel}
          </li>
        ) : null}
      </ul>
    </div>
  );
}

function PartyCard({ row }: { row: PartyStemmekartRow }) {
  const countLabel =
    row.bucket === 'delt'
      ? `${row.for} for · ${row.mot} mot`
      : row.bucket === 'for'
        ? `${row.for} representanter`
        : row.bucket === 'mot'
          ? `${row.mot} representanter`
          : `${row.ikkeTilstede} ikke til stede`;

  return (
    <li className="flex min-h-11 items-center gap-3 rounded-xl border border-border bg-card/80 px-3 py-2">
      <PartyMark label={row.partyLabel} className="h-9 w-9 shrink-0 rounded-lg">
        <PartyLogo partyName={row.partyLabel} decorative className="h-9 w-9 rounded-lg" />
      </PartyMark>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">{row.partyLabel}</p>
        <p className="text-xs text-muted-foreground">{countLabel}</p>
      </div>
      <span
        className={cn(
          'shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold',
          BUCKET_BADGE_CLASS[row.bucket],
        )}
      >
        {BUCKET_LABELS[row.bucket]}
      </span>
    </li>
  );
}

export function StemmekartPanel({ bundle }: { bundle: StemmekartBundle }) {
  const initialId = bundle.primaryVoteringId ?? bundle.options[0]?.voteringId ?? '';
  const [selectedId, setSelectedId] = useState(initialId);
  const [sortMode, setSortMode] = useState<'bucket' | 'party'>('bucket');

  const model = bundle.byVoteringId[selectedId] ?? bundle.byVoteringId[initialId];
  const grouped = useMemo(
    () => (model ? groupPartiesByBucket(model.parties) : null),
    [model],
  );

  const showSwitcher = bundle.options.length > 1;

  return (
    <section
      id={SAKSBRIEF_STEMMEKART_ANCHOR_ID}
      aria-labelledby="stemmekart-overskrift"
      className="scroll-mt-below-sak-tabs rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2
            id="stemmekart-overskrift"
            className="flex items-center gap-2 text-xl font-bold tracking-tight text-foreground"
          >
            <Users className="h-6 w-6 shrink-0 text-brand" aria-hidden />
            Stemmekart
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Hvordan representantene stemte — parti for parti, fra Stortingets åpne data.
          </p>
        </div>
        <Link
          href={routes.sammenlign}
          className="inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-medium text-brand underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <GitCompare className="h-4 w-4" aria-hidden />
          Sammenlign partier
        </Link>
      </div>

      {bundle.emptyMessage && !model?.totals ? (
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{bundle.emptyMessage}</p>
      ) : null}

      {model ? (
        <div className="mt-5 space-y-5">
          {showSwitcher ? (
            <div className="space-y-1.5">
              <label htmlFor="stemmekart-votering" className="text-sm font-medium text-foreground">
                Velg votering
              </label>
              <select
                id="stemmekart-votering"
                value={selectedId}
                onChange={(event) => setSelectedId(event.target.value)}
                className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {bundle.options.map((option) => (
                  <option key={option.voteringId} value={option.voteringId}>
                    {option.isPrimary ? '★ ' : ''}
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          ) : model.tema ? (
            <p className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">Votering: </span>
              {model.tema}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                'inline-flex items-center rounded-full border px-3 py-1 text-sm font-semibold',
                OUTCOME_BADGE_CLASS[model.outcome.kind],
              )}
            >
              {model.outcome.label}
            </span>
            {bundle.options.find((o) => o.voteringId === selectedId)?.isPrimary ? (
              <span className="text-xs text-muted-foreground">Hovedvotering</span>
            ) : null}
          </div>

          {model.vedtakstekst ? (
            <blockquote className="border-l-4 border-brand/40 pl-3 text-sm leading-relaxed text-foreground">
              {model.vedtakstekst}
            </blockquote>
          ) : null}

          {model.totals ? (
            <MajorityBar
              forPercent={model.totals.forPercent}
              motPercent={model.totals.motPercent}
              absentPercent={model.totals.ikkeTilstedePercent}
              forCount={model.totals.for}
              motCount={model.totals.mot}
              absentCount={model.totals.ikkeTilstede}
              representantTotal={model.totals.representantTotal}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              Denne voteringen har ingen elektroniske For/Mot-tall i Stortingets data.
            </p>
          )}

          {model.hasPartyBreakdown ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  Partiene
                </h3>
                <div
                  className="inline-flex rounded-lg border border-border bg-muted/30 p-0.5"
                  role="group"
                  aria-label="Sorter partiliste"
                >
                  {(
                    [
                      ['bucket', 'Etter resultat'],
                      ['party', 'A–Å'],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setSortMode(mode)}
                      className={cn(
                        'min-h-9 rounded-md px-2.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        sortMode === mode
                          ? 'bg-card text-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {sortMode === 'party' ? (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {[...model.parties]
                    .sort((a, b) => a.partyLabel.localeCompare(b.partyLabel, 'nb'))
                    .map((row) => (
                      <PartyCard key={row.partyId} row={row} />
                    ))}
                </ul>
              ) : (
                <div className="space-y-4">
                  {(Object.keys(BUCKET_LABELS) as PartyVoteBucket[]).map((bucket) => {
                    const items = grouped?.[bucket] ?? [];
                    if (items.length === 0) return null;
                    return (
                      <div key={bucket}>
                        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {BUCKET_LABELS[bucket]} ({items.length})
                        </h4>
                        <ul className="grid gap-2 sm:grid-cols-2">
                          {items.map((row) => (
                            <PartyCard key={row.partyId} row={row} />
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : model.totals ? (
            <p className="text-sm text-muted-foreground">
              Partifordeling er ikke tilgjengelig for denne voteringen i datasettet vi henter.
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}