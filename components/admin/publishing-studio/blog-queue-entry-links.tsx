import { Archive, ArrowRight, ClipboardCheck } from 'lucide-react';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { cn } from '@/lib/utils';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';

export function BlogQueueEntryLinks({
  approvalPath = adminHubRoutes.innhold.publiseringsstudio,
}: { approvalPath?: string } = {}) {
  const approvalHref = (view: 'pending' | 'archive') =>
    `${approvalPath}?${new URLSearchParams({ fane: 'godkjenning', type: 'blogginnlegg', view }).toString()}`;

  // These links cross server-rendered tabs on the same pathname. Full
  // navigation makes browser Back restore the previous tab's document.
  return (
    <section aria-label="Finn bloggutkast i godkjenningskøen" data-testid="blog-queue-entry-links" className="grid gap-3 sm:grid-cols-2">
      {([
        { view: 'pending', title: 'Til godkjenning', description: 'Se bloggutkast som venter på redaksjonell vurdering.', icon: ClipboardCheck },
        { view: 'archive', title: 'Arkiv og utløpte utkast', description: 'Finn tidligere utkast. Gjenoppretting av utløpte utkast sender dem tilbake til vurdering, ikke publisering.', icon: Archive },
      ] as const).map(({ view, title, description, icon: Icon }) => (
        <a key={view} href={approvalHref(view)} className={cn(
          'group flex min-h-11 min-w-0 items-start gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-brand/40 hover:bg-muted/30 motion-reduce:transition-none',
          VURDER_FOCUS_RING,
        )} data-testid={`blog-queue-link-${view}`}>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted/60 text-brand"><Icon className="h-5 w-5" aria-hidden /></span>
          <span className="min-w-0 flex-1 space-y-1">
            <span className="block text-sm font-semibold text-foreground">{title}</span>
            <span className="block text-xs leading-relaxed text-muted-foreground">{description}</span>
          </span>
          <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-brand" aria-hidden />
        </a>
      ))}
    </section>
  );
}
