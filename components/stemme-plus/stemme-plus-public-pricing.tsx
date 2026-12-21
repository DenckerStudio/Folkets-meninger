'use client';

import Link from 'next/link';
import { useAuth } from '@/hooks/use-auth';
import { StemmePlusAmountPicker } from '@/components/stemme-plus/stemme-plus-amount-picker';
import {
  DONATION_QUICK_AMOUNTS_NOK,
  ONE_TIME_DONATION_MAX_NOK,
  ONE_TIME_DONATION_MIN_NOK,
  STEMME_PLUS_QUICK_AMOUNTS_NOK,
  STEMME_PLUS_SUBSCRIPTION_MAX_NOK,
  STEMME_PLUS_SUBSCRIPTION_MIN_NOK,
} from '@/lib/stemme-plus/amount-nok';
import { STEMME_PLUS_MONTHLY_PRICE_NOK } from '@/lib/stemme-plus/constants';
import { minSideSectionHref } from '@/lib/min-side/sections';
import { loginWithNext } from '@/lib/safe-redirect';

type StemmePlusPublicPricingProps = {
  checkoutConfigured: boolean;
};

export function StemmePlusPublicPricing({ checkoutConfigured }: StemmePlusPublicPricingProps) {
  const { user, loading } = useAuth();
  const manageHref = minSideSectionHref('stemme-plus');

  const startSubscription = async (amountNok: number) => {
    if (!user) {
      globalThis.location.assign(loginWithNext(manageHref));
      return;
    }
    const res = await fetch('/api/stemme-plus/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amountNok }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(typeof json.error === 'string' ? json.error : 'Kunne ikke starte abonnement');
    }
    if (typeof json.url === 'string') {
      globalThis.location.assign(json.url);
    }
  };

  const startDonation = async (amountNok: number) => {
    const res = await fetch('/api/stemme-plus/donate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amountNok }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(typeof json.error === 'string' ? json.error : 'Kunne ikke starte donasjon');
    }
    if (typeof json.url === 'string') {
      globalThis.location.assign(json.url);
    }
  };

  if (!checkoutConfigured) {
    return (
      <p className="text-sm text-muted-foreground">
        Selvbetjent betaling er midlertidig utilgjengelig.{' '}
        <Link href={loginWithNext(manageHref)} className="font-medium text-brand hover:underline">
          Logg inn
        </Link>{' '}
        for å se status på Min side.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <StemmePlusAmountPicker
        title="Stemme+ månedlig abonnement"
        description={`Velg månedsbeløp fra ${STEMME_PLUS_SUBSCRIPTION_MIN_NOK} kr. Abonnementet gir deg Stemme+-fordeler hver måned.`}
        quickAmounts={STEMME_PLUS_QUICK_AMOUNTS_NOK}
        defaultAmount={STEMME_PLUS_MONTHLY_PRICE_NOK}
        minNok={STEMME_PLUS_SUBSCRIPTION_MIN_NOK}
        maxNok={STEMME_PLUS_SUBSCRIPTION_MAX_NOK}
        submitLabel={loading ? 'Laster…' : user ? 'Start månedlig abonnement' : 'Logg inn for å abonnere'}
        disabled={loading}
        onSubmit={startSubscription}
      />

      <StemmePlusAmountPicker
        title="Engangsdonasjon (uten abonnement)"
        description="Gi et enkelt beløp uten å opprette abonnement. Fungerer uten innlogging."
        quickAmounts={DONATION_QUICK_AMOUNTS_NOK}
        defaultAmount={100}
        minNok={ONE_TIME_DONATION_MIN_NOK}
        maxNok={ONE_TIME_DONATION_MAX_NOK}
        submitLabel="Gi engangsdonasjon"
        onSubmit={startDonation}
      />
    </div>
  );
}