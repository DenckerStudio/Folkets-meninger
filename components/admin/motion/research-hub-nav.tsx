'use client';

/**
 * Route-based Research hub tabs — sliding highlight from 21st.dev kuratlielia/tabs.
 * @see https://21st.dev/@kuratlielia/components/tabs
 * @see components/ui/animated-tabs.tsx
 */
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { RedditSpikeBadgeTabDot } from '@/components/admin/reddit-spike-badge-panel';
import type { ResearchLayoutTab } from '@/lib/admin/research/hub-tab';
import { appendResearchFixturePreview } from '@/lib/reddit-signals/preview';
import { adminHubRoutes } from '@/lib/admin/hub-routes';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

const SELECTION_LAYOUT_ID = 'research-hub-tab-selection';

type TabDef = {
  id: ResearchLayoutTab;
  label: string;
  href: string;
  testId?: string;
  dashed?: boolean;
};

function tabHref(id: ResearchLayoutTab, devPreview?: string): string {
  switch (id) {
    case 'sakssok':
      return appendResearchFixturePreview(
        `${adminHubRoutes.data.research}?view=sakssok`,
        devPreview,
      );
    case 'temaer':
      return appendResearchFixturePreview(`${routes.adminResearch}?view=temaer`, devPreview);
    case 'oppfanget':
      return appendResearchFixturePreview(routes.adminResearch, devPreview);
    case 'debatt':
      return routes.adminResearchDebateDrafts;
    case 'ai-minne':
      return appendResearchFixturePreview(
        `${adminHubRoutes.data.research}?verktoy=ai-minne`,
        devPreview,
      );
    case 'argumentkart':
      return adminHubRoutes.data.researchArgumentkart;
    default: {
      const _never: never = id;
      return _never;
    }
  }
}

function buildTabs(devPreview?: string): TabDef[] {
  return [
    {
      id: 'sakssok',
      label: 'Sakssøk',
      href: tabHref('sakssok', devPreview),
      testId: 'research-link-sakssok',
    },
    { id: 'temaer', label: 'Temaer og klynger', href: tabHref('temaer', devPreview) },
    { id: 'oppfanget', label: 'Oppfanget', href: tabHref('oppfanget', devPreview) },
    { id: 'debatt', label: 'Debattutkast', href: tabHref('debatt', devPreview) },
    { id: 'ai-minne', label: 'AI-minne', href: tabHref('ai-minne', devPreview) },
    {
      id: 'argumentkart',
      label: 'Argumentkart',
      href: tabHref('argumentkart', devPreview),
      testId: 'research-link-argumentkart',
      dashed: true,
    },
  ];
}

type Props = {
  active: ResearchLayoutTab;
  spikeBadgeActive?: boolean;
  devPreview?: string;
  className?: string;
};

export function ResearchHubNav({
  active,
  spikeBadgeActive = false,
  devPreview,
  className,
}: Props) {
  const reducedMotion = useReducedMotion();
  const tabs = buildTabs(devPreview);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const el = nav.querySelector<HTMLElement>('[data-research-hub-tab-active="true"]');
    if (!el) return;
    const navRect = nav.getBoundingClientRect();
    const tabRect = el.getBoundingClientRect();
    const tabCenter = tabRect.left + tabRect.width / 2;
    const navCenter = navRect.left + navRect.width / 2;
    const delta = tabCenter - navCenter;
    nav.scrollTo({
      left: nav.scrollLeft + delta,
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  }, [active, reducedMotion]);

  return (
    <LayoutGroup id="research-hub-nav">
      <div className="space-y-1">
        <p className="text-xs text-muted-foreground sm:hidden" data-testid="research-view-tabs-scroll-hint">
          Sveip for å se alle faner.
        </p>
        <nav
          ref={navRef}
          className={cn(
            'flex gap-1 overflow-x-auto scroll-smooth rounded-2xl border border-border bg-muted/40 p-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
            'mask-[linear-gradient(to_right,transparent_0,black_12px,black_calc(100%-12px),transparent_100%)] sm:mask-none',
            className,
          )}
          aria-label="Research-visninger"
          data-testid="research-view-tabs"
        >
        {tabs.map((tab) => {
          const isActive = tab.id === active;
          return (
            <Link
              key={tab.id}
              href={tab.href}
              data-research-hub-tab-active={isActive ? 'true' : undefined}
              data-testid={tab.testId ?? `research-hub-tab-${tab.id}`}
              className={cn(
                'relative inline-flex min-h-11 shrink-0 scroll-mx-3 items-center justify-center whitespace-nowrap rounded-xl px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                tab.dashed && !isActive ? 'border border-dashed border-border/80 bg-transparent' : '',
                isActive ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
              aria-current={isActive ? 'page' : undefined}
            >
              {isActive ? (
                <motion.span
                  layoutId={SELECTION_LAYOUT_ID}
                  className="absolute inset-0 rounded-xl bg-card shadow-sm"
                  transition={
                    reducedMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 380, damping: 32 }
                  }
                  aria-hidden
                />
              ) : null}
              <span className="relative z-10 inline-flex items-center gap-1">
                {tab.label}
                {tab.id === 'oppfanget' ? <RedditSpikeBadgeTabDot show={spikeBadgeActive} /> : null}
              </span>
            </Link>
          );
        })}
        </nav>
      </div>
    </LayoutGroup>
  );
}