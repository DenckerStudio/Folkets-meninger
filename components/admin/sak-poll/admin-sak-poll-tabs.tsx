import Link from 'next/link';
import { routes } from '@/lib/routes';
import type { AdminSakPollTabId } from '@/lib/admin/sak-poll-tabs';
import { cn } from '@/lib/utils';

const tabClass =
  'inline-flex min-h-11 items-center justify-center rounded-lg border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export function AdminSakPollTabs({
  active,
  searchQuery,
}: {
  active: AdminSakPollTabId;
  searchQuery?: string;
}) {
  const q = searchQuery?.trim();
  const sakerHref = q ? `${routes.adminSak}?q=${encodeURIComponent(q)}` : routes.adminSak;
  const kandidaterHref = `${routes.adminSak}?fane=kandidater`;

  return (
    <nav className="flex flex-wrap gap-2" aria-label="Sak-avstemninger" data-testid="admin-sak-poll-tabs">
      <Link
        href={sakerHref}
        className={cn(
          tabClass,
          active === 'saker'
            ? 'border-brand bg-brand/10 text-brand'
            : 'border-border bg-card text-foreground hover:bg-muted',
        )}
        aria-current={active === 'saker' ? 'page' : undefined}
        data-testid="admin-sak-poll-tab-saker"
      >
        Saker
      </Link>
      <Link
        href={kandidaterHref}
        className={cn(
          tabClass,
          active === 'kandidater'
            ? 'border-brand bg-brand/10 text-brand'
            : 'border-border bg-card text-foreground hover:bg-muted',
        )}
        aria-current={active === 'kandidater' ? 'page' : undefined}
        data-testid="admin-sak-poll-tab-kandidater"
      >
        Kandidater
      </Link>
    </nav>
  );
}