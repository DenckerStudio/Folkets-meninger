import Link from 'next/link';
import { RedditSpikeBadgeTabDot } from '@/components/admin/reddit-spike-badge-panel';
import { appendResearchFixturePreview } from '@/lib/reddit-signals/preview';
import { routes } from '@/lib/routes';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { cn } from '@/lib/utils';

const tabClass =
  'inline-flex min-h-11 items-center justify-center rounded-lg border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export type ResearchHubTab = 'oppfanget' | 'temaer' | 'debatt' | 'ai-minne' | 'sakssok';

export function ResearchViewTabs({
  active,
  spikeBadgeActive = false,
  devPreview,
}: {
  active: ResearchHubTab;
  spikeBadgeActive?: boolean;
  devPreview?: string;
}) {
  const oppfangetHref = appendResearchFixturePreview(routes.adminResearch, devPreview);
  const temaerHref = appendResearchFixturePreview(`${routes.adminResearch}?view=temaer`, devPreview);
  const debattHref = routes.adminResearchDebateDrafts;
  const aiMinneHref = appendResearchFixturePreview(
    `${adminHubRoutes.data.research}?verktoy=ai-minne`,
    devPreview,
  );
  const argumentkartHref = adminHubRoutes.data.researchArgumentkart;
  const sakssokHref = appendResearchFixturePreview(
    `${adminHubRoutes.data.research}?view=sakssok`,
    devPreview,
  );

  return (
    <nav className="flex flex-wrap gap-2" aria-label="Research-visninger">
      <Link
        href={sakssokHref}
        className={cn(
          tabClass,
          active === 'sakssok'
            ? 'border-brand bg-brand/10 text-brand'
            : 'border-border bg-card text-foreground hover:bg-muted',
        )}
        aria-current={active === 'sakssok' ? 'page' : undefined}
        data-testid="research-link-sakssok"
      >
        Sakssøk
      </Link>
      <Link
        href={temaerHref}
        className={cn(
          tabClass,
          active === 'temaer'
            ? 'border-brand bg-brand/10 text-brand'
            : 'border-border bg-card text-foreground hover:bg-muted',
        )}
        aria-current={active === 'temaer' ? 'page' : undefined}
      >
        Temaer og klynger
      </Link>
      <Link
        href={oppfangetHref}
        className={cn(
          tabClass,
          active === 'oppfanget'
            ? 'border-brand bg-brand/10 text-brand'
            : 'border-border bg-card text-foreground hover:bg-muted',
        )}
        aria-current={active === 'oppfanget' ? 'page' : undefined}
      >
        Oppfanget
        <RedditSpikeBadgeTabDot show={spikeBadgeActive} />
      </Link>
      <Link
        href={debattHref}
        className={cn(
          tabClass,
          active === 'debatt'
            ? 'border-brand bg-brand/10 text-brand'
            : 'border-border bg-card text-foreground hover:bg-muted',
        )}
        aria-current={active === 'debatt' ? 'page' : undefined}
      >
        Debattutkast
      </Link>
      <Link
        href={aiMinneHref}
        className={cn(
          tabClass,
          active === 'ai-minne'
            ? 'border-brand bg-brand/10 text-brand'
            : 'border-border bg-card text-foreground hover:bg-muted',
        )}
        aria-current={active === 'ai-minne' ? 'page' : undefined}
      >
        AI-minne
      </Link>
      <Link
        href={argumentkartHref}
        className={cn(
          tabClass,
          'border-dashed border-border bg-card text-foreground hover:bg-muted',
        )}
        data-testid="research-link-argumentkart"
      >
        Argumentkart
      </Link>
    </nav>
  );
}