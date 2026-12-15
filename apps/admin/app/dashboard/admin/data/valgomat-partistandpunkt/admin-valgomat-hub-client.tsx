'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { ListChecks } from 'lucide-react';
import AdminValgomatPartistandpunktClient from './admin-valgomat-partistandpunkt-client';
import AdminValgomatPastanderClient from './admin-valgomat-pastander-client';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import type { ValgomatPartyPositionAdminListResponse } from '@/lib/valgomat/party-positions/admin-service';
import type { ValgomatPartyPositionStatusFilter } from '@/lib/valgomat/party-positions/admin-schema';
import type { ValgomatPastandAdminListResponse } from '@/lib/valgomat/party-positions/pastander-admin-service';

export type ValgomatAdminView = 'partistandpunkt' | 'pastander';

const TABS: Array<{ id: ValgomatAdminView; label: string }> = [
  { id: 'partistandpunkt', label: 'Partistandpunkt' },
  { id: 'pastander', label: 'Påstander' },
];

export function parseValgomatAdminView(value: string | null | undefined): ValgomatAdminView {
  return value === 'pastander' ? 'pastander' : 'partistandpunkt';
}

export default function AdminValgomatHubClient({
  view,
  partyPositions,
  partyPositionStatus,
  partyPositionPartiId,
  partyPositionQ,
  pastander,
  pastanderAktiv,
  pastanderQ,
}: {
  view: ValgomatAdminView;
  partyPositions: ValgomatPartyPositionAdminListResponse;
  partyPositionStatus: ValgomatPartyPositionStatusFilter;
  partyPositionPartiId: string;
  partyPositionQ: string;
  pastander: ValgomatPastandAdminListResponse;
  pastanderAktiv: 'true' | 'false' | 'alle';
  pastanderQ: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const setView = (next: ValgomatAdminView) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === 'partistandpunkt') {
      params.delete('vis');
    } else {
      params.set('vis', next);
    }
    const qs = params.toString();
    router.replace(
      qs ? `${routes.adminValgomatPartistandpunkt}?${qs}` : routes.adminValgomatPartistandpunkt,
      { scroll: false },
    );
  };

  return (
    <div className="min-w-0 space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-foreground sm:text-2xl">
          <ListChecks className="h-6 w-6 shrink-0 text-brand" aria-hidden />
          Valgomat
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Administrer påstander og godkjenn kildebelagte partistandpunkt. Ingenting her er synlig
          for brukere ennå.
        </p>
      </div>

      <div
        className="-mx-1 flex snap-x snap-mandatory gap-1 overflow-x-auto rounded-xl bg-muted/50 p-1 [scrollbar-width:none] sm:mx-0 sm:snap-none sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden"
        role="tablist"
        aria-label="Valgomat-administrasjon"
      >
        {TABS.map((tab) => {
          const selected = view === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setView(tab.id)}
              className={cn(
                'inline-flex min-h-11 shrink-0 snap-start items-center justify-center rounded-lg px-3 py-2.5 text-sm font-medium transition-colors sm:min-w-[9rem]',
                selected
                  ? 'bg-card text-brand shadow-sm'
                  : 'text-muted-foreground hover:bg-card/60 hover:text-foreground',
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {view === 'pastander' ? (
        <AdminValgomatPastanderClient
          initialData={pastander}
          initialAktiv={pastanderAktiv}
          initialQ={pastanderQ}
        />
      ) : (
        <AdminValgomatPartistandpunktClient
          initialData={partyPositions}
          initialStatus={partyPositionStatus}
          initialPartiId={partyPositionPartiId}
          initialQ={partyPositionQ}
          hidePageHeader
        />
      )}
    </div>
  );
}