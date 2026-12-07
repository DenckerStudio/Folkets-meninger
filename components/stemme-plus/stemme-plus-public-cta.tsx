'use client';

import Link from 'next/link';
import { useAuth } from '@/hooks/use-auth';
import { minSideSectionHref } from '@/lib/min-side/sections';
import { loginWithNext } from '@/lib/safe-redirect';
import { cn } from '@/lib/utils';
import { touchTargetLinkClass } from '@/lib/touch-target';

const primaryCtaClass =
  'inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90';

type StemmePlusPublicCtaProps = {
  className?: string;
};

export function StemmePlusPublicCta({ className }: StemmePlusPublicCtaProps) {
  const { user, loading } = useAuth();
  const manageHref = minSideSectionHref('stemme-plus');
  const guestHref = loginWithNext(manageHref);

  if (loading) {
    return <p className={cn('text-sm text-muted-foreground', className)}>Laster…</p>;
  }

  if (user) {
    return (
      <Link href={manageHref} className={cn(primaryCtaClass, className)}>
        Gå til Stemme+ på Min side
      </Link>
    );
  }

  return (
    <div className={cn('flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center', className)}>
      <Link href={guestHref} className={primaryCtaClass}>
        Logg inn eller opprett konto
      </Link>
      <p className="text-sm text-muted-foreground">
        Etter innlogging finner du abonnement under{' '}
        <Link href={guestHref} className={cn(touchTargetLinkClass, 'font-medium text-brand hover:underline')}>
          Min side → Stemme+
        </Link>
        .
      </p>
    </div>
  );
}