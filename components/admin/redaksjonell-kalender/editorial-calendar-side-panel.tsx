'use client';

import { useCallback, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { EditorialCalendarItem } from '@/lib/admin/redaksjonell-kalender/types';
import { dayKey } from '@/lib/kalender-events';
import { formatDayHeading } from '@/lib/admin/redaksjonell-kalender/client-format';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

type EditorialCalendarSidePanelProps = {
  selectedKey: string;
  items: EditorialCalendarItem[];
  rescheduleApi?: string;
  onRescheduled?: (itemId: string, calendarAt: string) => void;
};

export function EditorialCalendarSidePanel({
  selectedKey,
  items,
  rescheduleApi = '/api/admin/redaksjonell-kalender/reschedule',
  onRescheduled,
}: EditorialCalendarSidePanelProps) {
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const selectedItem = items.find((row) => row.id === selectedItemId) ?? null;

  const planOnDay = useCallback(async () => {
    if (!selectedItemId) {
      setError('Velg et utkast i listen før du planlegger.');
      return;
    }
    if (selectedItem?.rescheduleDisabled) {
      setError('Dette elementet ligger i et eksternt system og kan ikke flyttes her.');
      return;
    }
    setPending(true);
    setError('');
    setMessage('');
    try {
      const res = await fetch(rescheduleApi, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemId: selectedItemId,
          dayKey: selectedKey,
          previousCalendarAt: selectedItem?.calendarAt ?? null,
        }),
      });
      const json = (await res.json()) as { calendarAt?: string; error?: string };
      if (!res.ok) {
        setError(typeof json.error === 'string' ? json.error : 'Kunne ikke endre dato.');
        return;
      }
      if (typeof json.calendarAt !== 'string') {
        setError('Server returnerte ikke ny planlagt tid.');
        return;
      }
      const calendarAt = json.calendarAt;
      setMessage('Planlagt dato er oppdatert. Ingenting er publisert.');
      onRescheduled?.(selectedItemId, calendarAt);
    } catch {
      setError('Kunne ikke endre dato.');
    } finally {
      setPending(false);
    }
  }, [onRescheduled, rescheduleApi, selectedItem, selectedItemId, selectedKey]);

  return (
    <aside className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-4">
      <h3 className="text-sm font-semibold text-foreground">{formatDayHeading(selectedKey)}</h3>
      <p className="text-xs text-muted-foreground">
        Velg et utkast og bruk «Planlegg på denne dagen» for å flytte planlagt tidspunkt (kun utkast /
        planlagt — ingen publisering).
      </p>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Ingen elementer denne dagen.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => setSelectedItemId(item.id)}
                className={cn(
                  'w-full rounded-lg border px-3 py-2 text-left text-sm transition-colors',
                  selectedItemId === item.id
                    ? 'border-brand bg-brand/10'
                    : 'border-border hover:bg-muted/40',
                  VURDER_FOCUS_RING,
                )}
              >
                <span className="font-medium text-foreground">{item.title}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {item.channel} · {item.status}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        disabled={pending || Boolean(selectedItem?.rescheduleDisabled)}
        onClick={() => void planOnDay()}
        className={cn(
          'inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-medium text-brand-foreground hover:opacity-90',
          VURDER_FOCUS_RING,
        )}
        data-testid="kalender-planlegg-dag"
      >
        {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
        Planlegg på denne dagen
      </button>
      {error ? (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="text-xs text-foreground" role="status">
          {message}
        </p>
      ) : null}
    </aside>
  );
}

export function defaultMobileCalendarView(): 'liste' | 'maned' {
  if (typeof window === 'undefined') return 'liste';
  return window.matchMedia('(max-width: 639px)').matches ? 'liste' : 'maned';
}

export function dayKeyFromItem(item: EditorialCalendarItem): string {
  return dayKey(new Date(item.calendarAt));
}