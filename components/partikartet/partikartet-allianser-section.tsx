'use client';

import { PartyLogo } from '@/components/politikere/party-logo';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import type { PartikartetPartyRankings } from '@/lib/partikartet/types';
import type { CrossBlocSurprise } from '@/lib/partikartet/party-pair-agreement';
import { partyBlocLabelNb } from '@/lib/partikartet/copy';
import { PARTY_BLOC } from '@/lib/partikartet/party-pair-agreement';
import { PARTY_LABELS as PARTY_NAMES } from '@/lib/stortinget-votering-rag';
import { Select } from '@/components/ui/select';

type PartikartetAllianserSectionProps = {
  partyIds: string[];
  rankingsByParty: Record<string, PartikartetPartyRankings>;
  crossBlocSurprises: CrossBlocSurprise[];
  focusPartyId: string;
  onFocusParty: (id: string) => void;
  onOpenPair: (a: string, b: string) => void;
};

function partyName(id: string): string {
  return PARTY_NAMES[id] ?? id;
}

function RankList({
  title,
  entries,
  onOpen,
}: {
  title: string;
  entries: PartikartetPartyRankings['allies'];
  onOpen: (partyId: string) => void;
}) {
  if (entries.length === 0) {
    return (
      <RankBlock title={title}>
        <p className="text-sm text-muted-foreground">Ingen tall med nok felles voteringer.</p>
      </RankBlock>
    );
  }

  return (
    <RankBlock title={title}>
      <ul className="space-y-2">
        {entries.map((entry) => (
          <li key={entry.partyId}>
            <button
              type="button"
              className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 text-left text-sm motion-safe:transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => onOpen(entry.partyId)}
            >
              <span className="flex items-center gap-2 font-medium">
                <PartyLogo partyName={partyName(entry.partyId)} decorative className="h-5 w-5" />
                {partyName(entry.partyId)}
              </span>
              <span className="shrink-0 text-right tabular-nums">
                <span className="block font-semibold">{entry.agreementPercent != null ? `${entry.agreementPercent}%` : '–'}</span>
                {entry.agreementPercent != null ? <span className="block text-xs text-muted-foreground">{entry.agree} av {entry.comparable}</span> : null}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </RankBlock>
  );
}

function RankBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      {children}
    </div>
  );
}

export function PartikartetAllianserSection({
  partyIds,
  rankingsByParty,
  crossBlocSurprises,
  focusPartyId,
  onFocusParty,
  onOpenPair,
}: PartikartetAllianserSectionProps) {
  const focus = rankingsByParty[focusPartyId];

  return (
    <section aria-labelledby="partikartet-allianser-heading" className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="partikartet-allianser-heading" className="text-lg font-semibold">
            Høyest og lavest enighet
          </h2>
          <p className="text-sm text-muted-foreground">
            De tre høyeste og laveste enighetsgradene for valgt parti i samme datagrunnlag som matrisen. Tallene viser stemmelikhet, ikke inngåtte allianser.
          </p>
        </div>
        <label className="grid gap-1 text-sm sm:min-w-[220px]">
          <span className="text-muted-foreground">Velg parti</span>
          <Select
            value={focusPartyId}
            onChange={(event) => onFocusParty(event.target.value)}
          >
            {partyIds.map((id) => (
              <option key={id} value={id}>
                {partyName(id)}
              </option>
            ))}
          </Select>
        </label>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <RankList
          title="Høyest stemmelikhet"
          entries={focus?.allies ?? []}
          onOpen={(other) => onOpenPair(focusPartyId, other)}
        />
        <RankList
          title="Lavest stemmelikhet"
          entries={focus?.opposites ?? []}
          onOpen={(other) => onOpenPair(focusPartyId, other)}
        />
      </div>

      <details className="rounded-2xl border border-border bg-card p-4">
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">Oversikt for alle partier</summary>
        <OverviewCards partyIds={partyIds} rankingsByParty={rankingsByParty} onOpenPair={onOpenPair} />
      </details>

      {crossBlocSurprises.length > 0 ? (
        <SurfaceCard className="space-y-3 p-4">
          <h3 className="text-sm font-semibold">Høy enighet på tvers av blokker</h3>
          <p className="text-sm text-muted-foreground">
            Partipar fra ulike grupperinger med særlig høy enighet i valgt utvalg (venstre, senter,
            høyre — grov inndeling for oversikt).
          </p>
          <ul className="flex flex-wrap gap-2">
            {crossBlocSurprises.map((item) => (
              <li key={`${item.partyA}-${item.partyB}`}>
                <button
                  type="button"
                  className="min-h-11 rounded-full border border-border bg-card px-3 text-sm hover:bg-muted/50"
                  onClick={() => onOpenPair(item.partyA, item.partyB)}
                >
                  {partyName(item.partyA)} ↔ {partyName(item.partyB)} · {item.agreementPercent}%
                </button>
              </li>
            ))}
          </ul>
        </SurfaceCard>
      ) : null}
    </section>
  );
}

function OverviewCards({
  partyIds,
  rankingsByParty,
  onOpenPair,
}: {
  partyIds: string[];
  rankingsByParty: Record<string, PartikartetPartyRankings>;
  onOpenPair: (a: string, b: string) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {partyIds.map((id) => {
        const ranking = rankingsByParty[id];
        const topAlly = ranking?.allies[0];
        const topOpposite = ranking?.opposites[0];
        return (
          <SurfaceCard key={id} className="min-w-0 space-y-2 p-3">
            <div className="flex items-center gap-2 font-medium">
              <PartyLogo partyName={partyName(id)} decorative className="h-6 w-6" />
              <span className="text-sm">{partyName(id)}</span>
            </div>
            {topAlly ? (
              <button
                type="button"
                className="block min-h-11 w-full text-left text-sm text-muted-foreground hover:text-foreground"
                onClick={() => onOpenPair(id, topAlly.partyId)}
              >
                Høyest: {partyName(topAlly.partyId)} ({topAlly.agreementPercent}%)
              </button>
            ) : null}
            {topOpposite ? (
              <button
                type="button"
                className="block min-h-11 w-full text-left text-sm text-muted-foreground hover:text-foreground"
                onClick={() => onOpenPair(id, topOpposite.partyId)}
              >
                Lavest: {partyName(topOpposite.partyId)} ({topOpposite.agreementPercent}%)
              </button>
            ) : null}
            <p className="text-[10px] text-muted-foreground">
              {PARTY_BLOC[id] ? `Blokk: ${partyBlocLabelNb(PARTY_BLOC[id])}` : null}
            </p>
          </SurfaceCard>
        );
      })}
    </div>
  );
}