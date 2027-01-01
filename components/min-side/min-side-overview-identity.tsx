import React from 'react';
import Link from 'next/link';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { ProfileCard } from '@/components/profile/profile-card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { StemmePlusBadge } from '@/components/profile/stemme-plus-badge';
import { minSideSectionHref } from '@/lib/min-side/sections';
import { buttonVariants } from '@/components/ui/button';

export function MinSideOverviewIdentity({
  user,
  isStemmePlus,
}: {
  user: User;
  isStemmePlus: boolean;
}) {
  const fullName = typeof user.user_metadata?.full_name === 'string'
    ? user.user_metadata.full_name.trim()
    : '';
  const displayName = fullName || user.email || 'Bruker';
  const initials = fullName
    ? fullName.split(/\s+/).filter(Boolean).map((part) => part[0]).slice(0, 2).join('').toUpperCase()
    : (user.email?.slice(0, 2).toUpperCase() || '?');

  return (
    <ProfileCard ariaLabel="Din konto" className="flex min-w-0 flex-col gap-4 space-y-0 md:flex-row md:items-center md:justify-between">
      <div className="flex min-w-0 items-center gap-3 sm:gap-4">
        <Avatar className="size-14 sm:size-16" aria-hidden>
          <AvatarFallback className="bg-brand/10 text-lg font-semibold text-brand">
            {initials}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">Din konto</p>
          <h2 className="break-words text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            {displayName}
          </h2>
          {isStemmePlus ? <div className="mt-1.5"><StemmePlusBadge /></div> : null}
        </div>
      </div>
      <Link
        href={minSideSectionHref('personvern')}
        className={buttonVariants({ variant: 'outline', className: 'min-h-11 min-w-0 justify-start self-start whitespace-normal px-3 md:self-center' })}
      >
        <ShieldCheck className="size-4 text-brand" aria-hidden />
        Profil og personvern
        <ArrowRight className="ml-auto size-4 text-muted-foreground" aria-hidden />
      </Link>
    </ProfileCard>
  );
}
