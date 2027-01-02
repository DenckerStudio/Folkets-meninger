'use client';

import { useSyncExternalStore } from 'react';
import type { PollJourneyLink } from '@/lib/polls/poll-journey';
import { sectionTabsRowClassName, sectionTabTriggerClassName } from '@/components/dashboard/section-tabs';

function subscribe(change: () => void) {
  window.addEventListener('hashchange', change);
  window.addEventListener('popstate', change);
  return () => { window.removeEventListener('hashchange', change); window.removeEventListener('popstate', change); };
}
const readHash = () => window.location.hash.slice(1);
const serverHash = () => '';

export function PollJourneyNav({ links }: { links: PollJourneyLink[] }) {
  const hash = useSyncExternalStore(subscribe, readHash, serverHash);
  const activeId = links.find(link => link.id === hash)?.id ?? links[0]?.id;
  if (links.length < 2) return null;
  return (
    <nav aria-label="Avstemningens deler" className="sticky sticky-below-site-header z-30 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
      <div className={sectionTabsRowClassName}>
        {links.map(link => (
          <a key={link.id} href={link.href} aria-current={link.id === activeId ? 'location' : undefined}
            className={sectionTabTriggerClassName(link.id === activeId)}>{link.label}</a>
        ))}
      </div>
    </nav>
  );
}
