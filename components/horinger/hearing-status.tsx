import { Clock } from 'lucide-react';
import { getHoringStatusBadgeClass } from '@/lib/stortinget-horinger';
import type { getHearingDisplay } from '@/lib/horinger/display';

type HearingDisplay = ReturnType<typeof getHearingDisplay>;

export function HearingStatus({ display }: { display: HearingDisplay }) {
  return (
    <span className={`inline-flex max-w-full items-center rounded-full px-2.5 py-1 text-xs font-semibold ${getHoringStatusBadgeClass(display.kind)}`}>
      {display.statusLabel}
    </span>
  );
}

export function HearingDeadline({ display }: { display: HearingDisplay }) {
  if (!display.deadlineDate && display.kind !== 'open' && display.kind !== 'planned') return null;
  return (
    <span className="inline-flex min-w-0 items-start gap-2 text-sm">
      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="min-w-0">
        <span className="font-medium text-foreground">
          {display.deadlineDate ? `${display.kind === 'open' ? 'Innspillsfrist' : 'Oppgitt frist'}: ${display.deadlineDate}${display.deadlineTime ? ` · kl. ${display.deadlineTime}` : ''}` : 'Innspillsfrist ikke oppgitt'}
        </span>
        {display.relativeDeadline ? (
          <span className="block text-xs text-muted-foreground">{display.relativeDeadline}</span>
        ) : null}
      </span>
    </span>
  );
}
