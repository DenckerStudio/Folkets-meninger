'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { ProfileCard } from '@/components/profile/profile-card';
import { Button } from '@/components/ui/button';

type StatusSlice = {
  has_stripe_customer?: boolean;
  subscription_status?: string | null;
  subscription_period_end?: string | null;
};

/** Nøytral selvbetjening for eksisterende Stripe-abonnement mens Stemme+ er pauset i produktet. */
export function StripeSubscriptionSelfService() {
  const [status, setStatus] = useState<StatusSlice | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/stemme-plus/status', { cache: 'no-store' });
      const json = (await res.json()) as StatusSlice;
      if (!res.ok) {
        setStatus(null);
        return;
      }
      setStatus(json);
    } catch {
      setStatus(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <ProfileCard title="Abonnement" description="Laster …">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Laster abonnementsstatus …
        </p>
      </ProfileCard>
    );
  }

  if (!status?.has_stripe_customer) {
    return null;
  }

  const openPortal = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/stemme-plus/portal', { method: 'POST' });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok) {
        throw new Error(json.error || 'Kunne ikke åpne abonnementsportal');
      }
      if (typeof json.url === 'string') {
        window.location.href = json.url;
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kunne ikke åpne abonnementsportal');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ProfileCard
      title="Abonnement"
      description="Administrer eller avslutt eksisterende abonnement i Stripe. Nye abonnement er midlertidig stengt."
    >
      {error ? (
        <p className="mb-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <p className="text-sm text-muted-foreground">
        {status.subscription_status
          ? `Status: ${status.subscription_status}`
          : 'Du har et aktivt eller tidligere abonnement knyttet til kontoen.'}
      </p>
      <Button type="button" className="mt-4 min-h-11" disabled={busy} onClick={() => void openPortal()}>
        {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
        Åpne abonnementsportal
      </Button>
    </ProfileCard>
  );
}