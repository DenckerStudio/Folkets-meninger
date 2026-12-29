'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export type StottDonateReturnState = 'success' | 'cancel' | null;

export function readStottDonateReturnFromSearch(search: string): StottDonateReturnState {
  const params = new URLSearchParams(search);
  const donate = params.get('donate');
  if (donate === 'success' || donate === 'cancel') return donate;
  return null;
}

export function stripDonateQueryFromSearch(search: string): string {
  const params = new URLSearchParams(search);
  if (!params.has('donate')) return search;
  params.delete('donate');
  const next = params.toString();
  return next ? `?${next}` : '';
}

export function StottDonationReturnBanner({
  donateReturn,
}: {
  donateReturn: StottDonateReturnState;
}) {
  const router = useRouter();

  useEffect(() => {
    if (!donateReturn) return;
    const path = window.location.pathname;
    const cleaned = stripDonateQueryFromSearch(window.location.search);
    router.replace(`${path}${cleaned}`, { scroll: false });
  }, [donateReturn, router]);

  if (donateReturn === 'success') {
    return (
      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-900 dark:text-emerald-100">
        <p className="font-semibold">Takk for donasjonen!</p>
        <p className="mt-1 text-emerald-800/90 dark:text-emerald-100/90">
          Vi har mottatt betalingen. Donasjonen gir ikke abonnement eller ekstra stemme.
        </p>
      </div>
    );
  }

  if (donateReturn === 'cancel') {
    return (
      <div className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
        Donasjonen ble avbrutt. Du kan prøve igjen når du vil.
      </div>
    );
  }

  return null;
}