'use client';

import React, { useId, useState } from 'react';
import Link from 'next/link';
import { routes } from '@/lib/routes';

/** Inline confirmation only; this never publishes an opinion or changes optional consents. */
export function OpinionStorageConsent({
  userId,
  onAccepted,
  onCancel,
}: {
  userId: string;
  onAccepted: () => void;
  onCancel: () => void;
}) {
  const id = useId();
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function grant() {
    if (!checked || busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/user/political-consent', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'grant_storage', expectedUserId: userId, storage: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.ok !== true) {
        setError(typeof data.error === 'string' ? data.error : 'Kunne ikke lagre samtykket.');
        return;
      }
      onAccepted();
    } catch {
      setError('Kunne ikke lagre samtykket. Prøv igjen.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div role="group" aria-labelledby={id} className="mt-3 space-y-3 rounded-xl border border-border bg-card p-4 text-foreground">
      <h3 id={id} className="text-sm font-semibold">Samtykke til lagring av politiske holdninger</h3>
      <p className="text-sm text-muted-foreground">
        Publiserte meninger og svar kan være synlige offentlig. Politisk holdningsdata og stemmehistorikk kan
        også brukes i anonym statistikk. Dette endrer ikke valgene dine for valgomat eller AI.
      </p>
      <label className="flex gap-2 text-sm">
        <input type="checkbox" checked={checked} disabled={busy} onChange={(e) => setChecked(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-brand" />
        <span>Jeg samtykker til at Folkets Meninger lagrer mine politiske holdninger, stemmer og meninger på kontoen min.</span>
      </label>
      <p className="text-xs text-muted-foreground">
        Du kan trekke samtykket i Min side → Personvern. Les mer i{' '}
        <Link href={routes.personvern} className="font-medium text-brand underline">personvernerklæringen</Link>.
        Dette publiserer ikke meningen eller innspillet. Etterpå velger du selv om du vil fortsette.
      </p>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={onCancel} className="min-h-11 rounded-lg border border-border px-3 text-sm">Ikke nå</button>
        <button type="button" disabled={!checked || busy} onClick={() => void grant()} className="min-h-11 rounded-lg bg-brand px-3 text-sm font-semibold text-brand-foreground disabled:opacity-50">
          {busy ? 'Lagrer…' : 'Gi samtykke'}
        </button>
      </div>
    </div>
  );
}
