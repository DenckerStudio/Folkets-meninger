import { ArrowUpRight } from 'lucide-react';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import type { StortingetSaksgang } from '@/lib/stortinget';
import { stortingetUrl } from '@/lib/stortinget-utils';

export function SaksgangerOverview({ saksganger }: { saksganger: StortingetSaksgang[] }) {
  const sorted = [...saksganger].sort((a, b) => a.navn.localeCompare(b.navn, 'no'));
  return (
    <div className="space-y-5">
      <SurfaceCard className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-medium">{sorted.length} saksganger i datagrunnlaget</p>
          <p className="mt-1 text-sm text-muted-foreground">Dette er oversikten over mulige saksganger, både historiske og aktive. Stegene viser ikke status for en bestemt sak.</p>
        </div>
        <a href={stortingetUrl('/eksport/saksganger', { format: 'json' })} className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-medium text-brand underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Stortingets datakilde <ArrowUpRight className="size-4" aria-hidden />
        </a>
      </SurfaceCard>
      <ul className="grid items-start gap-4 lg:grid-cols-2">
        {sorted.map((sg) => {
          const steps = [...(sg.saksgang_steg_liste ?? [])].sort((a, b) => (a.steg_nummer ?? 0) - (b.steg_nummer ?? 0));
          return (
            <li key={sg.id}>
              <SurfaceCard className="p-4 sm:p-5">
                <h2 className="text-base font-semibold text-foreground">{sg.navn}</h2>
                <p className="mt-1 text-xs text-muted-foreground">{steps.length ? `${steps.length} registrerte steg` : 'Ingen registrerte steg i datagrunnlaget'}</p>
                {steps.length > 0 && (
                  <ol className="mt-4 space-y-3 border-l border-border pl-4">
                    {steps.map((step) => (
                      <li key={step.id} className="relative min-h-7 text-sm">
                        <span aria-hidden className="absolute -left-[21px] top-1.5 size-2.5 rounded-full border border-border bg-card" />
                        {step.steg_nummer != null && <span className="mr-2 text-xs tabular-nums text-muted-foreground">Steg {step.steg_nummer}</span>}
                        <span className="font-medium text-foreground">{step.navn}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </SurfaceCard>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
