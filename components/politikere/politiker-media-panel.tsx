import { EmptyState } from '@/components/dashboard/empty-state';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { formatNrkDebattenSourceLabel } from '@/lib/politician-media/nrk-debatten-source-label';
import type { PoliticianMediaAppearance } from '@/lib/politician-media/types';

type PolitikerMediaPanelProps = {
  politicianName: string;
  appearances: PoliticianMediaAppearance[];
};

export function PolitikerMediaPanel({ politicianName, appearances }: PolitikerMediaPanelProps) {
  return (
    <section className="space-y-6" aria-labelledby="politiker-media-heading">
      <SurfaceCard className="p-4 sm:p-6" padded={false}>
        <h2 id="politiker-media-heading" className="text-xl font-bold text-foreground">
          I media
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Oppsummerte standpunkt fra NRK Debatten for {politicianName}. Lenken går til sendingen på
          tv.nrk.no — ikke ordrette sitater eller transkripsjon her.
        </p>
      </SurfaceCard>

      {appearances.length === 0 ? (
        <EmptyState
          compact
          title="Ingen medieopptredener ennå"
          description="Når vi har oppsummerte standpunkt fra NRK Debatten for denne politikeren, vises de her."
        />
      ) : (
        <div className="space-y-4">
          {appearances.map((item) => (
            <SurfaceCard key={item.id} className="space-y-3 p-4 sm:p-5" padded={false}>
              <h3 className="text-base font-semibold text-foreground">{item.topic}</h3>
              <p className="text-sm text-muted-foreground">{item.episodeTitle}</p>
              <p className="text-sm leading-relaxed text-foreground">{item.summaryStance}</p>
              <a
                href={item.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center text-sm font-medium text-brand underline-offset-4 hover:underline"
              >
                {formatNrkDebattenSourceLabel(item.airDate)}
              </a>
            </SurfaceCard>
          ))}
        </div>
      )}
    </section>
  );
}