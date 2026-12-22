'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { routes } from '@/lib/routes';
import { Button } from '@/components/ui/button';

export default function DetteSnakkesDetOmError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[dette-snakkes-det-om]', error);
  }, [error]);

  return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center">
      <h1 className="mb-2 text-2xl font-bold tracking-tight text-foreground">Noe gikk galt</h1>
      <p className="mb-6 text-muted-foreground">
        Vi kunne ikke laste oversikten akkurat nå. Prøv igjen, eller gå tilbake til forsiden.
      </p>
      <div className="flex flex-col justify-center gap-3 sm:flex-row">
        <Button type="button" onClick={reset}>
          Prøv igjen
        </Button>
        <Button variant="outline" nativeButton={false} render={<Link href={routes.home} />}>
          Gå til forsiden
        </Button>
      </div>
    </div>
  );
}