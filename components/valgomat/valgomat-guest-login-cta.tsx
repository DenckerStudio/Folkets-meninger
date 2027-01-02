import Link from 'next/link';
import { LogIn } from 'lucide-react';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { loginWithNext } from '@/lib/safe-redirect';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

export function ValgomatGuestLoginCta() {
  const loginHref = loginWithNext(routes.valgomat);

  return (
    <SurfaceCard className="border-brand/25 bg-brand/5 p-5" padded={false}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-foreground">Logg inn for å lagre resultatet ditt</h2>
          <p className="text-sm text-muted-foreground">
            Med konto lagres holdningene dine trygt, og du kan fortsette Valgomat på tvers av enheter.
          </p>
        </div>
        <Link
          href={loginHref}
          className={cn(
            'inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-brand-foreground',
            'transition-colors hover:bg-brand/90',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2',
          )}
        >
          <LogIn className="h-4 w-4" aria-hidden />
          Logg inn
        </Link>
      </div>
    </SurfaceCard>
  );
}