'use client';

import { PartyLogo } from '@/components/politikere/party-logo';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import type { PartikartetPartyRankings } from '@/lib/partikartet/types';
import type { CrossBlocSurprise } from '@/lib/partikartet/party-pair-agreement';
import { partyBlocLabelNb } from '@/lib/partikartet/copy';
import { PARTY_BLOC } from '@/lib/partikartet/party-pair-agreement';
import { PARTY_LABELS as PARTY_NAMES } from '@/lib/stortinget-votering-rag';
import { cn } from '@/lib/utils';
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
  variant,
  onOpen,
}: {
  title: string;
  entries: PartikartetPartyRankings['allies'];
  variant: 'ally' | 'opposite';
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
              className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 text-left text-sm transition-colors hover:bg-muted/50"
              onClick={() => onOpen(entry.partyId)}
            >
              <span className="flex items-center gap-2 font-medium">
                <PartyLogo partyName={partyName(entry.partyId)} decorative className="h-5 w-5" />
                {partyName(entry.partyId)}
              </span>
              <span
                className={cn(
                  'tabular-nums font-semibold',
                  variant === 'ally' ? 'text-brand' : 'text-brand-accent',
                )}
              >
                {entry.agreementPercent != null ? `${entry.agreementPercent}%` : '–'}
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
            Allianser og motpoler
          </h2>
          <p className="text-sm text-muted-foreground">
            De tre høyeste og laveste enighetsgradene for valgt parti, målt på samme voteringer som
            enighetskartet.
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

      <OverviewCards
        partyIds={partyIds}
        rankingsByParty={rankingsByParty}
        onOpenPair={onOpenPair}
      />

      <div className="grid gap-6 md:grid-cols-2">
        <RankList
          title="Nærmeste stemmeallierte"
          entries={focus?.allies ?? []}
          variant="ally"
          onOpen={(other) => onOpenPair(focusPartyId, other)}
        />
        <RankList
          title="Største motpoler"
          entries={focus?.opposites ?? []}
          variant="opposite"
          onOpen={(other) => onOpenPair(focusPartyId, other)}
        />
      </div>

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
    <div className="flex gap-3 overflow-x-auto pb-1 lg:grid lg:grid-cols-3 xl:grid-cols-4">
      {partyIds.map((id) => {
        const ranking = rankingsByParty[id];
        const topAlly = ranking?.allies[0];
        const topOpposite = ranking?.opposites[0];
        return (
          <SurfaceCard key={id} className="min-w-[200px] space-y-2 p-3">
            <div className="flex items-center gap-2 font-medium">
              <PartyLogo partyName={partyName(id)} decorative className="h-6 w-6" />
              <span className="text-sm">{partyName(id)}</span>
            </div>
            {topAlly ? (
              <button
                type="button"
                className="block w-full text-left text-xs text-muted-foreground hover:text-foreground"
                onClick={() => onOpenPair(id, topAlly.partyId)}
              >
                Nærmest: {partyName(topAlly.partyId)} ({topAlly.agreementPercent}%)
              </button>
            ) : null}
            {topOpposite ? (
              <button
                type="button"
                className="block w-full text-left text-xs text-muted-foreground hover:text-foreground"
                onClick={() => onOpenPair(id, topOpposite.partyId)}
              >
                Motpol: {partyName(topOpposite.partyId)} ({topOpposite.agreementPercent}%)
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