'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { CalendarClock, Loader2 } from 'lucide-react';
import {
  EditorialChannelBadge,
  EditorialStatusBadge,
} from '@/components/admin/redaksjonell-kalender/editorial-calendar-badges';
import type { EditorialCalendarItem } from '@/lib/admin/redaksjonell-kalender/types';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

type Props = {
  items: EditorialCalendarItem[];
  rescheduleApi?: string;
  onScheduled?: (itemId: string, calendarAt: string) => void;
};

export function EditorialCalendarUnscheduledPanel({
  items,
  rescheduleApi = '/api/admin/redaksjonell-kalender/reschedule',
  onScheduled,
}: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dayKey, setDayKey] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const selected = items.find((row) => row.id === selectedId) ?? null;

  const assignDate = useCallback(async () => {
    if (!selectedId || !dayKey.trim()) {
      setError('Velg utkast og fremtidig dato.');
      return;
    }
    setPending(true);
    setError('');
    setMessage('');
    try {
      const res = await fetch(rescheduleApi, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId: selectedId, dayKey: dayKey.trim() }),
      });
      const json = (await res.json()) as { calendarAt?: string; error?: string };
      if (!res.ok) {
        setError(typeof json.error === 'string' ? json.error : 'Kunne ikke sette planlagt dato.');
        return;
      }
      if (typeof json.calendarAt !== 'string') {
        setError('Server returnerte ikke planlagt tid.');
        return;
      }
      setMessage('Planlagt dato er satt. Utkastet flyttes til kalenderen — ingenting er publisert.');
      onScheduled?.(selectedId, json.calendarAt);
      setSelectedId(null);
      setDayKey('');
    } catch {
      setError('Kunne ikke sette planlagt dato.');
    } finally {
      setPending(false);
    }
  }, [dayKey, onScheduled, rescheduleApi, selectedId]);

  if (items.length === 0) return null;

  return (
    <section
      className="space-y-3 rounded-xl border border-dashed border-border bg-muted/20 p-4"
      aria-labelledby="kalender-uplanlagte-heading"
    >
      <div className="flex flex-wrap items-center gap-2">
        <CalendarClock className="h-5 w-5 text-brand" aria-hidden />
        <h2 id="kalender-uplanlagte-heading" className="text-base font-semibold text-foreground">
          Uplanlagte lokale utkast
        </h2>
        <span className="text-sm text-muted-foreground">({items.length})</span>
      </div>
      <p className="text-sm text-muted-foreground">
        Ett-klikks utkast uten planlagt tid. Velg en fremtidig dato for å legge dem i kalenderen uten
        godkjenning eller publisering.
      </p>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.id} className="rounded-lg border border-border bg-card p-3">
            <div className="flex flex-wrap items-center gap-2">
              <EditorialChannelBadge channel={item.channel} />
              <EditorialStatusBadge status={item.status} />
            </div>
            <p className="mt-2 text-sm font-medium text-foreground">{item.title}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={cn(
                  'min-h-11 rounded-lg border px-3 text-sm font-medium',
                  selectedId === item.id
                    ? 'border-brand bg-brand/10 text-foreground'
                    : 'border-border text-muted-foreground hover:bg-muted/40',
                  VURDER_FOCUS_RING,
                )}
              >
                Velg for planlegging
              </button>
              <Link
                href={item.reviewHref}
                className="inline-flex min-h-11 items-center rounded-lg border border-border px-3 text-sm font-medium text-brand hover:underline"
              >
                Åpne utkast
              </Link>
            </div>
          </li>
        ))}
      </ul>
      {selected ? (
        <div className="space-y-2 border-t border-border pt-3">
          <p className="text-sm text-foreground">
            Planlegg: <span className="font-medium">{selected.title}</span>
          </p>
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-foreground">Dato (frem i tid)</span>
            <input
              type="date"
              value={dayKey}
              onChange={(event) => setDayKey(event.target.value)}
              className="min-h-11 w-full max-w-xs rounded-lg border border-border bg-background px-3"
            />
          </label>
          <button
            type="button"
            disabled={pending}
            onClick={() => void assignDate()}
            className={cn(
              'inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-medium text-brand-foreground hover:opacity-90',
              VURDER_FOCUS_RING,
            )}
            data-testid="kalender-sett-planlagt-dato"
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            Sett planlagt dato
          </button>
        </div>
      ) : null}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="text-sm text-foreground" role="status">
          {message}
        </p>
      ) : null}
    </section>
  );
}