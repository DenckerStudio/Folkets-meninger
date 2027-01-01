'use client';

import { useSyncExternalStore } from 'react';
import { cn } from '@/lib/utils';
import { parseSakPageTabParam, type SakPageTabId } from '@/lib/sak/sak-page-tabs';

export type SaksbriefJumpLink = {
  id: string;
  label: string;
  href?: string;
};

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  window.addEventListener('popstate', onChange);
  window.addEventListener('sak-tab-url-sync', onChange);
  return () => {
    window.removeEventListener('hashchange', onChange);
    window.removeEventListener('popstate', onChange);
    window.removeEventListener('sak-tab-url-sync', onChange);
  };
}
const getLocation = () => JSON.stringify([window.location.hash.slice(1), new URLSearchParams(window.location.search).get('fane')]);
const serverLocation = () => '';

export function SaksbriefJumpNav({
  links,
  initialTab = 'oversikt',
  className,
}: {
  links: SaksbriefJumpLink[];
  initialTab?: SakPageTabId;
  className?: string;
}) {
  const location = useSyncExternalStore(subscribe, getLocation, serverLocation);
  const [hash, query] = location ? JSON.parse(location) as [string, string | null] : ['', null];
  const selectedTab = location ? parseSakPageTabParam(query ?? undefined) : initialTab;
  if (links.length < 2) return null;
  const activeId = links.find((link) => link.id === hash)?.id ??
    links.find((link) => link.id === selectedTab)?.id ?? (selectedTab === 'oversikt' ? links[0]?.id : undefined);
  return (
    <nav aria-label="Hopp til deler av saksbriefen" className={cn('relative border-b border-border', className)}>
      <div className="flex gap-4 overflow-x-auto scrollbar-thin sm:gap-6">
        {links.map((link) => (
          <a
            key={link.id}
            href={link.href ?? `#${link.id}`}
            aria-current={link.id === activeId ? 'location' : undefined}
            className={cn(
              'relative inline-flex min-h-11 shrink-0 items-center border-b-2 px-0.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-safe:transition-colors hover:text-brand',
              link.id === activeId ? 'border-brand text-brand' : 'border-transparent text-muted-foreground',
            )}
          >
            {link.label}
          </a>
        ))}
      </div>
    </nav>
  );
}
