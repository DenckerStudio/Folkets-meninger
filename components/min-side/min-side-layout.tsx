'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Settings } from 'lucide-react';
import {
  buildMinSideMainNavItems,
  minSideInnstillingerHref,
  resolveMinSideSectionId,
} from '@/lib/min-side/sections';
import { cn } from '@/lib/utils';

type MinSideLayoutProps = {
  children: React.ReactNode;
};

export function MinSideLayout({ children }: MinSideLayoutProps) {
  const pathname = usePathname() ?? '';
  const activeId = resolveMinSideSectionId(pathname);
  const navItems = buildMinSideMainNavItems();
  const settingsActive = activeId === 'innstillinger';

  return (
    <div className="min-w-0">
      <div className="border-b border-[#00205b]/10 bg-[#f7f8fb]/90 pb-8 pt-2 -mx-1 px-1 sm:mx-0 sm:rounded-2xl sm:border sm:border-[#00205b]/10 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand">Min profil</p>
            <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
              Min side
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              Holdninger, hjertesaker og påvirkning — innstillinger finner du bak tannhjulet.
            </p>
          </div>
          <Link
            href={minSideInnstillingerHref()}
            className={cn(
              'inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center self-start rounded-xl border transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2',
              settingsActive
                ? 'border-brand/40 bg-brand/10 text-brand'
                : 'border-border bg-card text-muted-foreground hover:border-brand/30 hover:text-foreground',
            )}
            aria-label="Innstillinger"
            aria-current={settingsActive ? 'page' : undefined}
          >
            <Settings className="h-5 w-5" aria-hidden />
          </Link>
        </div>

        <MinSideMobileNav activeId={activeId} items={navItems} className="mt-6 lg:hidden" />
      </div>

      <div className="min-w-0 pt-6 lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8">
        <MinSideSideNav activeId={activeId} items={navItems} className="hidden lg:block" />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}

function MinSideSideNav({
  activeId,
  items,
  className,
}: {
  activeId: string;
  items: ReturnType<typeof buildMinSideMainNavItems>;
  className?: string;
}) {
  return (
    <nav className={cn('space-y-1 lg:pt-2', className)} aria-label="Min profil">
      <ul className="space-y-1 rounded-2xl border border-border bg-card p-2 shadow-sm">
        {items.map((item) => {
          const active = item.id === activeId;
          const Icon = item.icon;
          return (
            <li key={item.id}>
              <Link
                href={item.href}
                className={cn(
                  'flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2',
                  active
                    ? 'bg-brand/10 text-brand'
                    : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground',
                )}
                aria-current={active ? 'page' : undefined}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function MinSideMobileNav({
  activeId,
  items,
  className,
}: {
  activeId: string;
  items: ReturnType<typeof buildMinSideMainNavItems>;
  className?: string;
}) {
  return (
    <div className={cn('-mx-1', className)}>
      <div
        className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="tablist"
        aria-label="Min profil"
      >
        {items.map((item) => {
          const active = item.id === activeId;
          const Icon = item.icon;
          return (
            <Link
              key={item.id}
              href={item.href}
              role="tab"
              aria-selected={active}
              className={cn(
                'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2',
                active
                  ? 'border-brand/40 bg-brand/10 text-brand'
                  : 'border-border bg-card text-muted-foreground hover:text-foreground',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden />
              {item.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}