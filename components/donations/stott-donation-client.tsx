'use client';

import { useState } from 'react';
import {
  StottDonationReturnBanner,
  type StottDonateReturnState,
} from '@/components/donations/stott-donation-return-banner';
import { StemmePlusAmountPicker } from '@/components/stemme-plus/stemme-plus-amount-picker';
import {
  DONATION_QUICK_AMOUNTS_NOK,
  ONE_TIME_DONATION_MAX_NOK,
  ONE_TIME_DONATION_MIN_NOK,
} from '@/lib/stemme-plus/amount-nok';

export function StottDonationClient({
  donateReturn = null,
}: {
  donateReturn?: StottDonateReturnState;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (amountNok: number) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/stemme-plus/donate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amountNok }),
      });
      const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok) {
        throw new Error(json.error || 'Kunne ikke starte donasjon');
      }
      if (typeof json.url === 'string') {
        window.location.href = json.url;
        return;
      }
      throw new Error('Fant ingen betalingsside.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kunne ikke starte donasjon');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <StottDonationReturnBanner donateReturn={donateReturn} />
      <p className="text-sm leading-relaxed text-muted-foreground">
        Donasjonen er frivillig og gir ikke tilgang til betalte funksjoner. Du kan donere med eller uten
        innlogging.
      </p>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <StemmePlusAmountPicker
        title="Velg beløp"
        description={`Engangsbetaling fra ${ONE_TIME_DONATION_MIN_NOK} kr.`}
        quickAmounts={DONATION_QUICK_AMOUNTS_NOK}
        defaultAmount={DONATION_QUICK_AMOUNTS_NOK[0] ?? ONE_TIME_DONATION_MIN_NOK}
        minNok={ONE_TIME_DONATION_MIN_NOK}
        maxNok={ONE_TIME_DONATION_MAX_NOK}
        submitLabel="Fortsett til betaling"
        disabled={busy}
        busy={busy}
        onSubmit={submit}
      />
    </div>
  );
}
