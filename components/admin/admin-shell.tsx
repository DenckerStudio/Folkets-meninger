'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ExternalLink, Shield } from 'lucide-react';
import {
  adminHubNavItem,
  adminNavIsActive,
  adminNavItems,
  type AdminNavItem,
} from '@/lib/admin/nav';
import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

const adminSectionNav = [adminHubNavItem, ...adminNavItems.filter((item) => item.status === 'active')];

function adminExternalAriaLabel(item: AdminNavItem): string {
  return item.externalAriaLabel ?? `${item.title} (åpnes i ny fane)`;
}

function adminNavLinkClass(active: boolean): string {
  return cn(
    'inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors',
    active
      ? 'bg-brand/10 text-brand'
      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
  );
}

type AdminShellProps = {
  children: React.ReactNode;
  /** Antall per `badgeCountKey` på admin-nav (f.eks. uleste innspill). */
  navBadgeCounts?: Record<string, number>;
};

function AdminNavBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-xs font-semibold tabular-nums text-white">
      {count > 99 ? '99+' : count}
    </span>
  );
}

export function AdminShell({ children, navBadgeCounts = {} }: AdminShellProps) {
  const pathname = usePathname() ?? '';

  return (
    <DashboardPage className="space-y-6">
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <Shield className="h-6 w-6 text-brand" aria-hidden />
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Admin</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Drift, innhold og statistikk.
        </p>
      </header>

      <nav
        className="-mx-1 flex gap-2 overflow-x-auto border-b border-border px-1 pb-4 sm:flex-wrap sm:overflow-visible"
        aria-label="Admin-navigasjon"
      >
        {adminSectionNav.map((item) => {
          if (!item.href) return null;
          const active = !item.external && adminNavIsActive(pathname, item.href);
          const Icon = item.icon;
          if (item.external) {
            return (
              <a
                key={item.id}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={adminExternalAriaLabel(item)}
                className={adminNavLinkClass(false)}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                {item.title}
                <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
              </a>
            );
          }
          const badgeCount =
            item.badgeCountKey && navBadgeCounts[item.badgeCountKey]
              ? navBadgeCounts[item.badgeCountKey]
              : 0;
          return (
            <Link
              key={item.id}
              href={item.href}
              className={adminNavLinkClass(active)}
              aria-current={active ? 'page' : undefined}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden />
              {item.title}
              <AdminNavBadge count={badgeCount ?? 0} />
            </Link>
          );
        })}
      </nav>

      <div>{children}</div>
    </DashboardPage>
  );
}

type AdminHubCardProps = {
  item: AdminNavItem;
};

export function AdminHubCard({ item }: AdminHubCardProps) {
  const Icon = item.icon;
  const isComing = item.status === 'coming';

  const cardClassName = cn(
    'flex h-full flex-col rounded-xl border border-border bg-card p-5 shadow-sm transition-colors',
    !isComing && item.href && 'hover:border-brand/40 hover:bg-muted/30',
    isComing && 'opacity-80',
  );

  const inner = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-brand/10 text-brand">
            <Icon className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h2 className="font-semibold text-foreground">{item.title}</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">{item.description}</p>
          </div>
        </div>
        {isComing ? (
          <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
            Kommer
          </span>
        ) : null}
      </div>
      {!isComing && item.href ? (
        item.external ? (
          <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-brand">
            Åpne
            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </span>
        ) : (
          <span className="mt-4 text-sm font-medium text-brand">Åpne →</span>
        )
      ) : (
        <p className="mt-4 text-xs text-muted-foreground">Planlagt admin-verktøy.</p>
      )}
    </>
  );

  if (!isComing && item.href) {
    if (item.external) {
      return (
        <a
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={adminExternalAriaLabel(item)}
          className={cardClassName}
        >
          {inner}
        </a>
      );
    }
    return (
      <Link href={item.href} className={cardClassName}>
        {inner}
      </Link>
    );
  }

  return <article className={cardClassName}>{inner}</article>;
}

export function AdminHubGrid() {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {adminNavItems.map((item) => (
        <AdminHubCard key={item.id} item={item} />
      ))}
    </div>
  );
}

export function AdminBackLink() {
  return (
    <Link href={routes.admin} className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline">
      ← Tilbake til admin
    </Link>
  );
}
