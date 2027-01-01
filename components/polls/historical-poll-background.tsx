import { ChevronDown } from 'lucide-react';
import { HISTORICAL_POLL_BACKGROUND_LABEL } from '@/lib/polls/historical-background';

/** Preserve the original historical text in full, without presenting it as current
 * verified facts. Native disclosure works by keyboard, touch and without JS. */
export function HistoricalPollBackground({ summary, theme = false }: { summary: string; theme?: boolean }) {
  return (
    <details className="group rounded-xl border border-border bg-muted/30">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <span>{HISTORICAL_POLL_BACKGROUND_LABEL}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground motion-safe:transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-3 border-t border-border p-3">
        <p className="text-xs leading-relaxed text-muted-foreground">
          {theme
            ? 'Temasaken ble brukt som historisk bakgrunn for en avsluttet avstemning. Den gjengis her slik den er bevart, uten ny faktasjekk.'
            : 'Teksten vises slik den er bevart fra avstemningen. Den kan være utdatert eller inneholde utsagn uten direkte dokumentasjon. Kildelenkene er knyttet til avstemningen; de dokumenterer ikke nødvendigvis hvert utsagn.'}
        </p>
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">{summary}</p>
      </div>
    </details>
  );
}
