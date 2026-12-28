'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { HeartHandshake, Loader2 } from 'lucide-react';
import { formatLongDate } from '@/lib/format/date';
import { useChatOverlay } from '@/components/chat/chat-overlay-context';
import { CivicTick } from '@/components/icons/civic';
import { ByokSettings, type ByokMetaView } from '@/components/profile/byok-settings';
import { ProfileCard } from '@/components/profile/profile-card';
import { StemmePlusBadge } from '@/components/profile/stemme-plus-badge';
import { StemmePlusAmountPicker } from '@/components/stemme-plus/stemme-plus-amount-picker';
import { SupportPoolSection } from '@/components/stemme-plus/support-pool-section';
import { Button } from '@/components/ui/button';
import {
  DONATION_QUICK_AMOUNTS_NOK,
  ONE_TIME_DONATION_MAX_NOK,
  ONE_TIME_DONATION_MIN_NOK,
  STEMME_PLUS_QUICK_AMOUNTS_NOK,
  STEMME_PLUS_SUBSCRIPTION_MAX_NOK,
  STEMME_PLUS_SUBSCRIPTION_MIN_NOK,
} from '@/lib/stemme-plus/amount-nok';
import {
  STEMME_PLUS_BENEFITS,
  STEMME_PLUS_MONTHLY_PRICE_NOK,
  STEMME_PLUS_NON_INFLUENCE_NOTE,
} from '@/lib/stemme-plus/constants';
import type { LlmProvider } from '@/lib/byok/providers';

type StemmePlusStatus = {
  tier: 'free' | 'stemme_plus';
  subscription_status: string | null;
  subscription_period_end: string | null;
  monthly_price_nok: number;
  checkout_configured: boolean;
  has_stripe_customer: boolean;
  byok_encryption_ready: boolean;
  has_byok: boolean;
  byok: { provider: LlmProvider; model: string; key_last4: string } | null;
};

type ProfileStemmePlusProps = {
  /** Same check as GET /api/stemme-plus/status (`isStripeCheckoutConfigured`). */
  checkoutConfigured: boolean;
  isAdmin: boolean;
  showByok?: boolean;
};

export function ProfileStemmePlus({
  checkoutConfigured: serverCheckoutConfigured,
  isAdmin,
  showByok = true,
}: ProfileStemmePlusProps) {
  const { openChat } = useChatOverlay();
  const router = useRouter();
  const [status, setStatus] = useState<StemmePlusStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [donateBusy, setDonateBusy] = useState(false);
  const [checkoutBanner, setCheckoutBanner] = useState<'success' | 'cancel' | null>(null);
  const [donateBanner, setDonateBanner] = useState<'success' | 'cancel' | null>(null);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/stemme-plus/status', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Kunne ikke hente status');
      }
      setStatus(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kunne ikke hente status');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const checkoutResult = params.get('checkout');
    const donateResult = params.get('donate');
    let changed = false;
    if (checkoutResult === 'success' || checkoutResult === 'cancel') {
      setCheckoutBanner(checkoutResult);
      if (checkoutResult === 'success') {
        void loadStatus();
      }
      params.delete('checkout');
      changed = true;
    }
    if (donateResult === 'success' || donateResult === 'cancel') {
      setDonateBanner(donateResult);
      params.delete('donate');
      changed = true;
    }
    if (!changed) return;
    const next = params.toString();
    const path = window.location.pathname;
    router.replace(next ? `${path}?${next}` : path, { scroll: false });
  }, [loadStatus, router]);

  const isActive = status?.tier === 'stemme_plus';
  const price = status?.monthly_price_nok ?? STEMME_PLUS_MONTHLY_PRICE_NOK;
  const checkoutConfigured =
    status != null ? status.checkout_configured : serverCheckoutConfigured;
  const startCheckout = async (amountNok: number) => {
    setCheckoutBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/stemme-plus/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amountNok }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(typeof json.error === 'string' ? json.error : 'Kunne ikke starte betaling');
      }
      if (typeof json.url === 'string') {
        window.location.href = json.url;
        return;
      }
      throw new Error('Fant ingen betalingsside. Prøv igjen om litt.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kunne ikke starte betaling');
    } finally {
      setCheckoutBusy(false);
    }
  };

  const startDonation = async (amountNok: number) => {
    setDonateBusy(true);
    setError(null);
    try {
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
        window.location.href = json.url;
        return;
      }
      throw new Error('Fant ingen betalingsside. Prøv igjen om litt.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kunne ikke starte donasjon');
    } finally {
      setDonateBusy(false);
    }
  };

  const openPortal = async () => {
    setCheckoutBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/stemme-plus/portal', { method: 'POST' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(typeof json.error === 'string' ? json.error : 'Kunne ikke åpne kundeportal');
      }
      if (typeof json.url === 'string') {
        window.location.href = json.url;
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kunne ikke åpne kundeportal');
    } finally {
      setCheckoutBusy(false);
    }
  };

  const byokInitial: ByokMetaView = status?.byok
    ? {
        provider: status.byok.provider,
        model: status.byok.model,
        keyLast4: status.byok.key_last4,
      }
    : null;

  return (
    <div data-stemme-plus-settings="">
    <ProfileCard
      title="Stemme+"
      description={`Støtt utviklingen (månedlig abonnement fra ${STEMME_PLUS_SUBSCRIPTION_MIN_NOK} kr/mnd). ${STEMME_PLUS_NON_INFLUENCE_NOTE}`}
    >
      <SupportPoolSection className="mb-5" />

      {checkoutBanner === 'success' ? (
        <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-900 dark:text-emerald-100">
          <p className="font-semibold">Betaling mottatt</p>
          <p className="mt-1 text-emerald-800/90 dark:text-emerald-100/90">
            {isActive
              ? 'Stemme+ er aktivert. Takk for støtten!'
              : 'Vi aktiverer Stemme+ straks Stripe bekrefter abonnementet. Oppdater siden om litt hvis merket mangler.'}
          </p>
        </div>
      ) : null}
      {checkoutBanner === 'cancel' ? (
        <div className="mb-4 rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
          Betalingen ble avbrutt. Du kan prøve igjen når du vil.
        </div>
      ) : null}
      {donateBanner === 'success' ? (
        <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-900 dark:text-emerald-100">
          <p className="font-semibold">Takk for donasjonen!</p>
          <p className="mt-1 text-emerald-800/90 dark:text-emerald-100/90">
            Engangsdonasjonen gir ikke Stemme+-abonnement.
          </p>
        </div>
      ) : null}
      {donateBanner === 'cancel' ? (
        <div className="mb-4 rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
          Donasjonen ble avbrutt. Du kan prøve igjen når du vil.
        </div>
      ) : null}
      <div className="rounded-xl border border-border bg-muted/30 p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
            <HeartHandshake className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">
              {isActive ? 'Takk for at du støtter oss!' : `Støttemedlemskap — ${price} kr/mnd`}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Stemme, utforsk og høringer forblir gratis. Stemme+ gir merker, rikere varsler og chat med
              din egen nøkkel. {STEMME_PLUS_NON_INFLUENCE_NOTE}
            </p>
          </div>
        </div>
      </div>

      <ul className="mt-4 space-y-2.5">
        {STEMME_PLUS_BENEFITS.map((benefit) => (
          <li key={benefit} className="flex items-start gap-2 text-sm text-foreground">
            <CivicTick className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
            {benefit}
          </li>
        ))}
      </ul>

      {loading ? (
        <p className="mt-4 inline-flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Laster status…
        </p>
      ) : null}

      {error ? <p className="mt-4 text-sm text-destructive">{error}</p> : null}

      {status && isActive ? (
        <div className="mt-5 space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <StemmePlusBadge size="md" />
            <button
              type="button"
              onClick={() => openChat()}
              className="inline-flex min-h-11 items-center px-1 text-sm font-medium text-brand hover:underline"
            >
              Åpne chat
            </button>
          </div>
          {status.subscription_period_end ? (
            <p className="text-sm text-muted-foreground">
              Gyldig til{' '}
              {formatLongDate(status.subscription_period_end)}
            </p>
          ) : null}
          {status.has_stripe_customer ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full sm:w-auto"
              onClick={() => void openPortal()}
              disabled={checkoutBusy}
            >
              Administrer abonnement
            </Button>
          ) : (
            <p className="text-sm text-muted-foreground">
              Medlemskapet ditt er aktivt.
            </p>
          )}
          {showByok ? (
            <ByokSettings
              encryptionReady={status.byok_encryption_ready}
              initial={byokInitial}
              isAdmin={isAdmin}
            />
          ) : null}
        </div>
      ) : checkoutConfigured ? (
        <StemmePlusAmountPicker
          className="mt-5"
          title="Stemme+ månedlig abonnement"
          description={`Velg månedsbeløp fra ${STEMME_PLUS_SUBSCRIPTION_MIN_NOK} kr. Du får medlemsfordeler hver måned til du avslutter abonnementet.`}
          quickAmounts={STEMME_PLUS_QUICK_AMOUNTS_NOK}
          defaultAmount={STEMME_PLUS_MONTHLY_PRICE_NOK}
          minNok={STEMME_PLUS_SUBSCRIPTION_MIN_NOK}
          maxNok={STEMME_PLUS_SUBSCRIPTION_MAX_NOK}
          submitLabel="Start månedlig abonnement"
          disabled={loading}
          busy={checkoutBusy}
          onSubmit={startCheckout}
        />
      ) : null}

      {checkoutConfigured ? (
        <StemmePlusAmountPicker
          className="mt-5"
          title="Engangsdonasjon (uten abonnement)"
          description="Støtt arbeidet vårt med et enkelt beløp. Gir ikke Stemme+-fordeler og oppretter ikke abonnement."
          quickAmounts={DONATION_QUICK_AMOUNTS_NOK}
          defaultAmount={100}
          minNok={ONE_TIME_DONATION_MIN_NOK}
          maxNok={ONE_TIME_DONATION_MAX_NOK}
          submitLabel="Gi engangsdonasjon"
          disabled={loading}
          busy={donateBusy}
          onSubmit={startDonation}
        />
      ) : null}
    </ProfileCard>
    </div>
  );
}
