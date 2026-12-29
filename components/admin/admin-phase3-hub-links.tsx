import Link from 'next/link';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

export type AdminPhase3HubPage = 'statistikk' | 'drift' | 'datakilder';

const HUB_LINKS: { id: AdminPhase3HubPage; label: string; href: string }[] = [
  { id: 'statistikk', label: 'Statistikk', href: adminHubRoutes.statistikk },
  { id: 'drift', label: 'Drift og helse', href: adminHubRoutes.driftOgHelse },
  {
    id: 'datakilder',
    label: 'Datakilder og indeks',
    href: adminHubRoutes.data.datakilderIndeks,
  },
];

type Props = {
  current: AdminPhase3HubPage;
  className?: string;
};

/** Krysslenker mellom fase 3-sidene (Statistikk, Drift, Datakilder). */
export function AdminPhase3HubLinks({ current, className }: Props) {
  return (
    <nav
      aria-label="Relaterte adminsider"
      data-testid="admin-phase3-hub-links"
      className={cn('flex flex-wrap items-center gap-2 text-sm', className)}
    >
      <span className="text-muted-foreground">Relatert:</span>
      {HUB_LINKS.map((link) =>
        link.id === current ? (
          <span
            key={link.id}
            className="rounded-lg bg-muted px-3 py-1.5 font-medium text-foreground"
            aria-current="page"
          >
            {link.label}
          </span>
        ) : (
          <Link
            key={link.id}
            href={link.href}
            className={cn(
              'inline-flex min-h-11 items-center rounded-lg border border-border px-3 font-medium text-foreground hover:bg-muted/50',
              VURDER_FOCUS_RING,
            )}
          >
            {link.label}
          </Link>
        ),
      )}
    </nav>
  );
}